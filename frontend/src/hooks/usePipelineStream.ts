// ============================================================
// Pillar 3: Lean Real-Time Synchronization
// Subscribes to Supabase WAL replication channels for both
// pipeline_jobs and pipeline_events tables.
// The React UI is a pure reactive visualizer — it holds no
// business logic and introduces no local state sync bugs.
// All state is derived from database events only.
// ============================================================

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { PipelineJob, PipelineEvent, PipelineMetrics } from 'shared/interfaces';

interface PipelineStreamState {
  jobs: PipelineJob[];
  events: PipelineEvent[];
  metrics: PipelineMetrics | null;
  loading: boolean;
  error: string | null;
}

export function usePipelineStream(): PipelineStreamState & { refetchMetrics: () => void } {
  const [jobs, setJobs] = useState<PipelineJob[]>([]);
  const [events, setEvents] = useState<PipelineEvent[]>([]);
  const [metrics, setMetrics] = useState<PipelineMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = useCallback(async () => {
    const res = await fetch('/api/pipeline/metrics');
    if (res.ok) setMetrics(await res.json());
  }, []);

  useEffect(() => {
    // 1. Load initial state on mount
    const init = async () => {
      try {
        const [jobsRes] = await Promise.all([
          fetch('/api/pipeline/jobs?status=queued&limit=50'),
          fetchMetrics(),
        ]);
        if (jobsRes.ok) setJobs(await jobsRes.json());
      } catch (e) {
        setError('Failed to load initial pipeline state');
      } finally {
        setLoading(false);
      }
    };

    init();

    // 2. WAL subscription: pipeline_jobs
    // Handles both INSERT (new job) and UPDATE (status transition)
    const jobsChannel = supabase
      .channel('pipeline:jobs')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pipeline_jobs' },
        (payload) => {
          setJobs((prev) => [payload.new as PipelineJob, ...prev]);
          fetchMetrics(); // refresh aggregates on every job change
        })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pipeline_jobs' },
        (payload) => {
          setJobs((prev) =>
            prev.map((j) => j.id === (payload.new as PipelineJob).id
              ? payload.new as PipelineJob
              : j),
          );
          fetchMetrics();
        })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') console.log('[WAL] pipeline_jobs subscribed');
      });

    // 3. WAL subscription: pipeline_events (audit log)
    const eventsChannel = supabase
      .channel('pipeline:events')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pipeline_events' },
        (payload) => {
          setEvents((prev) => [payload.new as PipelineEvent, ...prev.slice(0, 99)]);
        })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') console.log('[WAL] pipeline_events subscribed');
      });

    return () => {
      supabase.removeChannel(jobsChannel);
      supabase.removeChannel(eventsChannel);
    };
  }, [fetchMetrics]);

  return { jobs, events, metrics, loading, error, refetchMetrics: fetchMetrics };
}
