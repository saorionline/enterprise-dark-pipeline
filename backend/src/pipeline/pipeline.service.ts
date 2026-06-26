// ============================================================
// Pillar 1: Deterministic Business Logic
// The service owns the pipeline state machine. It never touches
// HTTP primitives (those stay in the controller) and never
// duplicates in-memory state (that lives in the DB exclusively).
// ============================================================

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PipelineRepository } from './pipeline.repository';
import { CreatePipelineJobDto } from './create-pipeline-job.dto';
import { PipelineJob, PipelineMetrics } from '../../../shared/interfaces';

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name);

  constructor(private readonly repo: PipelineRepository) {}

  // ── Public API ───────────────────────────────────────────────────────────

  async enqueue(dto: CreatePipelineJobDto): Promise<PipelineJob> {
    const job = await this.repo.insertJob(dto);
    await this.repo.logEvent(job.id, 'ingest', `Job received from source: ${dto.source}`);
    return job;
  }

  async enqueueBatch(dtos: CreatePipelineJobDto[]): Promise<PipelineJob[]> {
    const jobs = await this.repo.batchInsertJobs(dtos);
    this.logger.log(`Batch enqueued: ${jobs.length} jobs`);
    return jobs;
  }

  async getMetrics(): Promise<PipelineMetrics> {
    return this.repo.getMetrics();
  }

  // ── Background Worker ────────────────────────────────────────────────────
  // Runs every 5 seconds. Picks up queued jobs in priority order and
  // advances them through the state machine: queued → processing → committed.
  // Cron is intentionally "boring" — predictable cadence, no event storms.
  @Cron(CronExpression.EVERY_5_SECONDS)
  async processQueuedJobs(): Promise<void> {
    const queued = await this.repo.findByStatus('queued', 10, 0);
    if (queued.length === 0) return;

    this.logger.debug(`Processing ${queued.length} queued job(s)`);

    for (const job of queued) {
      await this.processOne(job);
    }
  }

  // ── Private: single job state machine ───────────────────────────────────
  private async processOne(job: PipelineJob): Promise<void> {
    const start = Date.now();

    // Step 1: Claim the job — optimistic lock via status guard in SQL.
    // If another worker already claimed it, transitionStatus returns null.
    const claimed = await this.repo.transitionStatus(job.id, 'queued', 'processing');
    if (!claimed) {
      this.logger.debug(`Job ${job.id} already claimed by another worker — skipping`);
      return;
    }

    await this.repo.logEvent(job.id, 'transform', 'Job claimed and processing started');

    try {
      // Step 2: Simulate deterministic processing work
      await this.simulateWork(job.priority);

      // Step 3: Commit — Supabase Realtime broadcasts the UPDATE to the frontend
      await this.repo.transitionStatus(job.id, 'processing', 'committed');
      const duration = Date.now() - start;
      await this.repo.logEvent(job.id, 'commit', 'Job committed to database', duration);
      await this.repo.logEvent(job.id, 'broadcast', 'Realtime WAL event emitted to subscribers');

      this.logger.log(`Job ${job.id} committed in ${duration}ms`);
    } catch (err) {
      await this.repo.transitionStatus(job.id, 'processing', 'failed');
      await this.repo.logEvent(job.id, 'commit', `Job failed: ${(err as Error).message}`);
      this.logger.error(`Job ${job.id} failed`, (err as Error).stack);
    }
  }

  // Simulates CPU-bound work proportional to priority
  // (priority 1 = fastest — higher urgency, lighter weight)
  private simulateWork(priority: 1 | 2 | 3): Promise<void> {
    const ms = priority === 1 ? 300 : priority === 2 ? 700 : 1400;
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
