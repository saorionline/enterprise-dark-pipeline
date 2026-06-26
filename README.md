# Enterprise Dark Pipeline

**Real-Time Data Lifecycle Prototype** — React · NestJS · Supabase

---

## Executive Summary

This prototype serves as the technical proof-of-concept for the **Enterprise Dark Pipeline**: a system designed to ingest, process, and broadcast high-throughput background data without sacrificing system stability or introducing state drift.

Instead of hiding database logic behind heavy, unpredictable abstraction layers, this module highlights **"boring" SQL efficiency** — leveraging raw and highly optimized ORM queries, native relational integrity, and Supabase's real-time constructs to handle heavy background operations seamlessly.

---

## Architecture

```
[ React UI — Pure Reactive Visualizer ]
         │  ▲
         │  │ WAL Realtime Broadcast (WebSocket)
         ▼  │
[ Supabase / PostgreSQL ]
    ↑  Composite B-Tree indexes
    │  Advisory locks for concurrency control
    │  Cascading FK constraints
    │
[ NestJS Pipeline Engine ]
    ├── Controller  — strict validation boundary (no business logic)
    ├── Service     — deterministic state machine (queued → processing → committed)
    └── Repository  — all SQL explicit, paginated, index-backed
```

---

## Core Technical Pillars

### 1. Predictable Domain Architecture (NestJS)

Separation of concerns enforced at the module level:

- **Controller** (`pipeline.controller.ts`): routing and DTO validation only — no business logic leaks in
- **Service** (`pipeline.service.ts`): owns the state machine; advances jobs through `queued → processing → committed` with a background `@Cron` worker
- **Repository** (`pipeline.repository.ts`): the only layer that speaks SQL — all queries are explicit, named-column, and paginated

Idempotent ingestion: endpoints handle concurrent, duplicated webhook retries safely. The optimistic concurrency check in `transitionStatus` prevents double-processing at the SQL level, not in application memory.

### 2. "Boring" SQL Efficiency & Relational Modeling

See `migrations/001_pipeline_schema.sql` for the full blueprint.

- **Composite B-Tree Index** on `(status, priority, created_at)` — covers the exact `ORDER BY` pattern in `findByStatus`, preventing full-table scans at any row count
- **Partial Index** on active jobs only (`WHERE status IN ('queued', 'processing')`) — committed and failed rows are excluded from the active read path entirely
- **Batch INSERT** path in `batchInsertJobs` — single multi-row statement instead of N individual requests; reduces round-trips and connection pool pressure under load
- **Aggregation RPC** `get_pipeline_metrics()` — single SQL function call replaces four separate `COUNT` queries for the metrics panel
- **Cascading FK** on `pipeline_events.job_id` — audit log stays in sync with zero application-level cleanup logic

### 3. Lean Real-Time Synchronization (Supabase + React)

- **WAL Replication**: Supabase streams Write-Ahead Log events from both `pipeline_jobs` and `pipeline_events` tables directly to the React frontend. The UI never polls.
- **Two independent channels**: `pipeline:jobs` handles INSERT + UPDATE (status transitions); `pipeline:events` handles the audit log stream.
- **Pure reactive UI**: `App.tsx` holds no business state — it's a subscriber only. All state is derived from database events. No local sync bugs are possible because there is no local state to sync.

---

## Project Structure

```
enterprise-dark-pipeline/
├── shared/
│   └── interfaces.ts              ← TS contracts (frontend + backend)
├── migrations/
│   └── 001_pipeline_schema.sql    ← Schema, indexes, RLS, RPC function
├── backend/                       ← NestJS engine (port 3001)
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   └── pipeline/
│   │       ├── pipeline.module.ts
│   │       ├── pipeline.controller.ts  ← POST /api/pipeline/jobs
│   │       ├── pipeline.service.ts     ← State machine + @Cron worker
│   │       ├── pipeline.repository.ts  ← All SQL — explicit, paginated
│   │       └── create-pipeline-job.dto.ts
│   ├── .env.example
│   └── package.json
└── frontend/                      ← React + Vite visualizer (port 5173)
    ├── src/
    │   ├── App.tsx
    │   ├── lib/supabaseClient.ts
    │   ├── hooks/
    │   │   └── usePipelineStream.ts   ← Dual WAL subscription
    │   └── components/
    │       ├── PipelineMetrics.tsx    ← Aggregated stats panel
    │       ├── PipelineDashboard.tsx  ← Live job feed + audit log
    │       └── JobSubmitForm.tsx      ← Job ingestion form
    └── package.json
```

---

## Key Code Locations

| What to read | File | Why it matters |
|---|---|---|
| Shared contracts | `shared/interfaces.ts` | Single source of truth — no type drift |
| Schema + indexes | `migrations/001_pipeline_schema.sql` | The full SQL blueprint |
| SQL optimization | `backend/src/pipeline/pipeline.repository.ts` | Explicit queries, batch insert, optimistic lock |
| State machine | `backend/src/pipeline/pipeline.service.ts` | Deterministic `@Cron` worker |
| WAL subscription | `frontend/src/hooks/usePipelineStream.ts` | Dual-channel Realtime setup |

---

## Setup

### Prerequisites

- Node.js 18+
- A free [Supabase](https://supabase.com) project

### 1. Run the migration

Paste `migrations/001_pipeline_schema.sql` into the **Supabase SQL Editor** and run it.

Then enable Realtime on both tables:
> Supabase Dashboard → Database → Replication → enable `pipeline_jobs` and `pipeline_events`

### 2. Backend

```bash
cd backend
cp .env.example .env
# Fill in SUPABASE_URL and SUPABASE_SERVICE_KEY
npm install
npm run start:dev
# API → http://localhost:3001
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
# App → http://localhost:5173
```

### 4. Try it

1. Open `http://localhost:5173`
2. Submit a job with source `webhook` and priority `1`
3. Watch the metrics panel update and the job card move from `QUEUED → PROCESSING → COMMITTED` in real time — driven entirely by database events, no polling

---

## Tech Stack

- **React 18** + Vite + TypeScript
- **NestJS 10** — modular architecture, validation pipes, scheduled tasks
- **PostgreSQL** via Supabase — composite indexes, partial indexes, cascading FKs, advisory locks
- **Supabase Realtime** — WAL-based WebSocket broadcast
- **class-validator** — runtime DTO enforcement on the backend

---

## .gitignore

```
node_modules/
dist/
.env
*.local
.DS_Store
```

---

## Connect to GitHub

```bash
# From inside the enterprise-dark-pipeline/ folder:
git init
git add .
git commit -m "feat: Enterprise Dark Pipeline — NestJS + SQL optimization + Supabase Realtime"
git remote add origin https://github.com/saorionline/enterprise-dark-pipeline.git
git push -u origin main
```
