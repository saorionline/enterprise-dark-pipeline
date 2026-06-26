// ============================================================
// Pillar 3: Pure Reactive Visualizer
// No local business logic — renders exactly what the database
// says. Status colors are driven by the PipelineStatus type.
// ============================================================

import { PipelineJob, PipelineEvent } from 'shared/interfaces';

interface Props {
  jobs: PipelineJob[];
  events: PipelineEvent[];
}

const statusConfig = {
  queued:     { color: '#64748b', label: 'QUEUED'     },
  processing: { color: '#f59e0b', label: 'PROCESSING', pulse: true },
  committed:  { color: '#22c55e', label: 'COMMITTED'  },
  failed:     { color: '#ef4444', label: 'FAILED'     },
};

const priorityLabel: Record<number, string> = { 1: 'HIGH', 2: 'NORMAL', 3: 'LOW' };
const priorityColor: Record<number, string>  = { 1: '#ef4444', 2: '#f59e0b', 3: '#64748b' };

export function PipelineDashboard({ jobs, events }: Props) {
  return (
    <div style={styles.grid}>
      {/* Job feed */}
      <div style={styles.panel}>
        <div style={styles.panelHeader}>
          <span style={styles.panelTitle}>Live Job Feed</span>
          <span style={styles.live}>● WAL STREAM</span>
        </div>

        {jobs.length === 0 ? (
          <p style={styles.empty}>No jobs yet. Submit a job to watch the pipeline.</p>
        ) : (
          <div style={styles.list}>
            {jobs.map((job) => {
              const cfg = statusConfig[job.status];
              return (
                <div key={job.id} style={styles.jobCard}>
                  <div style={styles.jobTop}>
                    <span style={{
                      ...styles.statusBadge,
                      color: cfg.color,
                      borderColor: cfg.color + '40',
                      background: cfg.color + '15',
                    }}>
                      {cfg.label}
                    </span>
                    <span style={{ ...styles.priorityBadge, color: priorityColor[job.priority] }}>
                      P{job.priority} {priorityLabel[job.priority]}
                    </span>
                    <span style={styles.jobTime}>
                      {new Date(job.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <p style={styles.jobSource}>source: <code style={styles.code}>{job.source}</code></p>
                  <p style={styles.jobPayload}>{job.payload}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Audit event log */}
      <div style={styles.panel}>
        <div style={styles.panelHeader}>
          <span style={styles.panelTitle}>Audit Event Log</span>
          <span style={styles.live}>● REALTIME</span>
        </div>

        {events.length === 0 ? (
          <p style={styles.empty}>Events will appear here as jobs move through the pipeline.</p>
        ) : (
          <div style={styles.list}>
            {events.map((ev) => (
              <div key={ev.id} style={styles.eventRow}>
                <span style={{ ...styles.eventType, color: eventColor(ev.event_type) }}>
                  [{ev.event_type.toUpperCase()}]
                </span>
                <span style={styles.eventMsg}>{ev.message}</span>
                {ev.duration_ms != null && (
                  <span style={styles.eventDuration}>{ev.duration_ms}ms</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function eventColor(type: string): string {
  return { ingest: '#3b82f6', transform: '#f59e0b', commit: '#22c55e', broadcast: '#a855f7' }[type] ?? '#64748b';
}

const styles: Record<string, React.CSSProperties> = {
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' },
  panel: {
    background: '#0f1520',
    border: '1px solid #1e2d40',
    borderRadius: '10px',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    maxHeight: '480px',
    overflow: 'hidden',
  },
  panelHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' },
  panelTitle: { fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#475569' },
  live: { fontSize: '0.65rem', fontWeight: 700, color: '#22c55e', animation: 'pulse-dot 2s infinite' },
  list: { display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', flex: 1 },
  empty: { color: '#334155', fontSize: '0.8rem', textAlign: 'center', padding: '32px 0' },
  jobCard: {
    background: '#0a1020',
    border: '1px solid #1e2d40',
    borderRadius: '6px',
    padding: '10px 12px',
    flexShrink: 0,
  },
  jobTop: { display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' },
  statusBadge: {
    fontSize: '0.65rem', fontWeight: 700, fontFamily: 'monospace',
    padding: '2px 6px', borderRadius: '4px', border: '1px solid',
  },
  priorityBadge: { fontSize: '0.65rem', fontFamily: 'monospace', fontWeight: 600 },
  jobTime: { fontSize: '0.65rem', color: '#334155', marginLeft: 'auto' },
  jobSource: { fontSize: '0.75rem', color: '#475569', marginBottom: '4px' },
  jobPayload: { fontSize: '0.78rem', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  code: { fontFamily: 'monospace', color: '#3b82f6', background: '#0a1828', padding: '0 4px', borderRadius: '3px' },
  eventRow: { display: 'flex', gap: '8px', alignItems: 'baseline', flexShrink: 0 },
  eventType: { fontSize: '0.65rem', fontFamily: 'monospace', fontWeight: 700, flexShrink: 0 },
  eventMsg: { fontSize: '0.78rem', color: '#64748b', flex: 1 },
  eventDuration: { fontSize: '0.65rem', color: '#334155', fontFamily: 'monospace', flexShrink: 0 },
};
