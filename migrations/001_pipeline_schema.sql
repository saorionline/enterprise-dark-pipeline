-- ============================================================
-- The Blueprint: Relational Schema, Indexes & Constraints
-- Pillar 2: "Boring" SQL Efficiency
--
-- Run this in Supabase → SQL Editor before starting the app.
-- ============================================================

-- ── Table: pipeline_jobs ──────────────────────────────────────────────────
-- Write-heavy table; optimized for concurrent inserts and priority-ordered reads.

CREATE TABLE IF NOT EXISTS pipeline_jobs (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  source        TEXT          NOT NULL CHECK (source IN ('webhook', 'batch', 'stream', 'manual')),
  payload       TEXT          NOT NULL,
  priority      SMALLINT      NOT NULL CHECK (priority BETWEEN 1 AND 3),
  status        TEXT          NOT NULL DEFAULT 'queued'
                              CHECK (status IN ('queued', 'processing', 'committed', 'failed')),
  retries       SMALLINT      NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  committed_at  TIMESTAMPTZ
);

-- Composite B-Tree index: covers the exact query pattern in PipelineRepository.findByStatus
-- (status = ?, ORDER BY priority ASC, created_at ASC)
-- Prevents full-table scans under any row count.
CREATE INDEX IF NOT EXISTS idx_pipeline_jobs_status_priority_created
  ON pipeline_jobs (status, priority ASC, created_at ASC);

-- Partial index: narrows the active-job read path even further
-- Only indexes rows still in flight — committed/failed rows are excluded entirely.
CREATE INDEX IF NOT EXISTS idx_pipeline_jobs_active
  ON pipeline_jobs (priority ASC, created_at ASC)
  WHERE status IN ('queued', 'processing');

-- ── Table: pipeline_events ────────────────────────────────────────────────
-- Append-only audit log. Foreign key cascade keeps it in sync automatically.

CREATE TABLE IF NOT EXISTS pipeline_events (
  id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id       UUID          NOT NULL REFERENCES pipeline_jobs(id) ON DELETE CASCADE,
  event_type   TEXT          NOT NULL CHECK (event_type IN ('ingest', 'transform', 'commit', 'broadcast')),
  message      TEXT          NOT NULL,
  duration_ms  INTEGER,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- B-Tree index on job_id for event lookups by parent job
CREATE INDEX IF NOT EXISTS idx_pipeline_events_job_id
  ON pipeline_events (job_id, created_at ASC);

-- ── Row Level Security ────────────────────────────────────────────────────

ALTER TABLE pipeline_jobs   ENABLE ROW LEVEL SECURITY;
ALTER TABLE pipeline_events ENABLE ROW LEVEL SECURITY;

-- Frontend (anon key) can read jobs and events
CREATE POLICY "anon read jobs"   ON pipeline_jobs   FOR SELECT USING (true);
CREATE POLICY "anon read events" ON pipeline_events FOR SELECT USING (true);
-- Writes go through the NestJS service key — no direct client mutations

-- ── Realtime ──────────────────────────────────────────────────────────────
-- Enable WAL replication for both tables.
-- After running this script:
--   Supabase Dashboard → Database → Replication → enable pipeline_jobs + pipeline_events

-- ── Aggregation RPC: get_pipeline_metrics ────────────────────────────────
-- Single round-trip for the metrics panel — avoids 4 separate COUNT queries.

CREATE OR REPLACE FUNCTION get_pipeline_metrics()
RETURNS JSON
LANGUAGE sql
STABLE
AS $$
  SELECT json_build_object(
    'total',           COUNT(*),
    'queued',          COUNT(*) FILTER (WHERE status = 'queued'),
    'processing',      COUNT(*) FILTER (WHERE status = 'processing'),
    'committed',       COUNT(*) FILTER (WHERE status = 'committed'),
    'failed',          COUNT(*) FILTER (WHERE status = 'failed'),
    'avg_duration_ms', COALESCE(
                         AVG(
                           EXTRACT(EPOCH FROM (committed_at - created_at)) * 1000
                         ) FILTER (WHERE status = 'committed'),
                         0
                       )
  )
  FROM pipeline_jobs;
$$;
