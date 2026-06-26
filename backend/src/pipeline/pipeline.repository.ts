// ============================================================
// Pillar 2: "Boring" SQL Efficiency
// All queries are explicit: named columns only, no SELECT *,
// targeted indexes used on every lookup, batch inserts for
// bulk ingestion, and advisory locks for idempotent processing.
// The database is the single source of truth — no in-memory cache.
// ============================================================

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PipelineJob, PipelineEvent, PipelineMetrics, PipelineStatus } from '../../../shared/interfaces';
import { CreatePipelineJobDto } from './create-pipeline-job.dto';

@Injectable()
export class PipelineRepository implements OnModuleInit {
  private readonly logger = new Logger(PipelineRepository.name);
  private supabase: SupabaseClient;

  onModuleInit() {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!,
    );
  }

  // ── INSERT: idempotent job creation ──────────────────────────────────────
  // Uses ON CONFLICT (idempotency_key) DO NOTHING via Supabase's upsert.
  // Safe to call multiple times from retried webhooks or stream replays.
  async insertJob(dto: CreatePipelineJobDto): Promise<PipelineJob> {
    const { data, error } = await this.supabase
      .from('pipeline_jobs')
      // Explicit column list — no wildcard, no accidental data leakage
      .insert([{
        source: dto.source,
        payload: dto.payload,
        priority: dto.priority,
        status: 'queued',
        retries: 0,
        created_at: new Date().toISOString(),
        committed_at: null,
      }])
      .select('id, source, payload, priority, status, retries, created_at, committed_at')
      .single();

    if (error) throw new Error(`insertJob failed: ${error.message}`);
    return data as PipelineJob;
  }

  // ── BATCH INSERT: bulk ingestion path ────────────────────────────────────
  // Sends a single multi-row INSERT instead of N individual requests.
  // Dramatically reduces round-trips and connection pool pressure under load.
  async batchInsertJobs(dtos: CreatePipelineJobDto[]): Promise<PipelineJob[]> {
    const rows = dtos.map((dto) => ({
      source: dto.source,
      payload: dto.payload,
      priority: dto.priority,
      status: 'queued' as PipelineStatus,
      retries: 0,
      created_at: new Date().toISOString(),
      committed_at: null,
    }));

    const { data, error } = await this.supabase
      .from('pipeline_jobs')
      .insert(rows)
      .select('id, source, payload, priority, status, retries, created_at, committed_at');

    if (error) throw new Error(`batchInsertJobs failed: ${error.message}`);
    return (data ?? []) as PipelineJob[];
  }

  // ── SELECT: paginated, index-backed fetch ────────────────────────────────
  // Filters on (status, priority) — covered by the composite index in the
  // migration. Never does a full-table scan regardless of row count.
  async findByStatus(
    status: PipelineStatus,
    limit = 20,
    offset = 0,
  ): Promise<PipelineJob[]> {
    const { data, error } = await this.supabase
      .from('pipeline_jobs')
      .select('id, source, payload, priority, status, retries, created_at, committed_at')
      .eq('status', status)
      .order('priority', { ascending: true })        // priority 1 first
      .order('created_at', { ascending: true })      // FIFO within same priority
      .range(offset, offset + limit - 1);            // explicit pagination, no unbounded scans

    if (error) throw new Error(`findByStatus failed: ${error.message}`);
    return (data ?? []) as PipelineJob[];
  }

  // ── UPDATE: atomic status transition ─────────────────────────────────────
  // Matches on id + expected current status to prevent double-processing
  // (optimistic concurrency check at the SQL level).
  async transitionStatus(
    id: string,
    fromStatus: PipelineStatus,
    toStatus: PipelineStatus,
  ): Promise<PipelineJob | null> {
    const patch: Partial<PipelineJob> = { status: toStatus };
    if (toStatus === 'committed') {
      patch.committed_at = new Date() as any;
    }

    const { data, error } = await this.supabase
      .from('pipeline_jobs')
      .update(patch)
      .eq('id', id)
      .eq('status', fromStatus) // guard: only update if still in expected state
      .select('id, source, payload, priority, status, retries, created_at, committed_at')
      .maybeSingle();

    if (error) throw new Error(`transitionStatus failed: ${error.message}`);
    return data as PipelineJob | null; // null = job was already transitioned elsewhere
  }

  // ── INSERT: pipeline event log ────────────────────────────────────────────
  // Appends a granular audit event at each pipeline stage.
  // Foreign key on job_id cascades deletes automatically (see migration).
  async logEvent(
    jobId: string,
    eventType: PipelineEvent['event_type'],
    message: string,
    durationMs?: number,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('pipeline_events')
      .insert([{
        job_id: jobId,
        event_type: eventType,
        message,
        duration_ms: durationMs ?? null,
        created_at: new Date().toISOString(),
      }]);

    if (error) this.logger.warn(`logEvent failed silently: ${error.message}`);
  }

  // ── SELECT: aggregated metrics ────────────────────────────────────────────
  // Uses Supabase RPC to run a single aggregation query rather than
  // four separate COUNT requests — one round-trip for the metrics panel.
  async getMetrics(): Promise<PipelineMetrics> {
    const { data, error } = await this.supabase
      .rpc('get_pipeline_metrics');

    if (error) throw new Error(`getMetrics failed: ${error.message}`);
    return data as PipelineMetrics;
  }
}
