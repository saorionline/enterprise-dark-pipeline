// ============================================================
// Shared TypeScript Contract
// Single source of truth imported by both frontend and backend.
// Prevents type drift between the React visualizer and the
// NestJS pipeline engine without duplicating definitions.
// ============================================================

export type PipelineStatus = 'queued' | 'processing' | 'committed' | 'failed';

export type PipelineEventType = 'ingest' | 'transform' | 'commit' | 'broadcast';

// What the client sends to trigger a pipeline job
export interface CreatePipelineJobDto {
  source: string;       // origin identifier (e.g. 'webhook', 'batch', 'stream')
  payload: string;      // serialized data packet
  priority: 1 | 2 | 3; // 1 = high, 2 = normal, 3 = low
}

// Full pipeline job as stored in PostgreSQL
export interface PipelineJob extends CreatePipelineJobDto {
  id: string;
  status: PipelineStatus;
  retries: number;
  created_at: Date;
  committed_at: Date | null;
}

// Granular event emitted at each stage of the pipeline
export interface PipelineEvent {
  id: string;
  job_id: string;
  event_type: PipelineEventType;
  message: string;
  duration_ms: number | null;
  created_at: Date;
}

// Real-time WAL replication payload shape from Supabase
export interface RealtimePipelinePayload {
  new: PipelineJob | PipelineEvent;
  old: Partial<PipelineJob | PipelineEvent>;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  table: 'pipeline_jobs' | 'pipeline_events';
}

// Aggregated metrics for the dashboard panel
export interface PipelineMetrics {
  total: number;
  queued: number;
  processing: number;
  committed: number;
  failed: number;
  avg_duration_ms: number;
}
