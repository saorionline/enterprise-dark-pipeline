import { PipelineMetrics as IMetrics } from 'shared/interfaces';

interface Props { metrics: IMetrics | null; }

const stat = (label: string, value: string | number, color: string) => (
  <div style={styles.stat}>
    <span style={{ ...styles.dot, background: color }} />
    <div>
      <p style={styles.statValue}>{value}</p>
      <p style={styles.statLabel}>{label}</p>
    </div>
  </div>
);

export function PipelineMetrics({ metrics }: Props) {
  if (!metrics) return (
    <div style={styles.wrapper}>
      <p style={{ color: '#475569', fontSize: '0.8rem' }}>Loading metrics...</p>
    </div>
  );

  return (
    <div style={styles.wrapper}>
      <p style={styles.heading}>Pipeline Metrics</p>
      <div style={styles.grid}>
        {stat('Total Jobs',       metrics.total,                          '#64748b')}
        {stat('Queued',           metrics.queued,                         '#64748b')}
        {stat('Processing',       metrics.processing,                     '#f59e0b')}
        {stat('Committed',        metrics.committed,                      '#22c55e')}
        {stat('Failed',           metrics.failed,                         '#ef4444')}
        {stat('Avg Duration',     `${Math.round(metrics.avg_duration_ms)}ms`, '#3b82f6')}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    background: '#0f1520',
    border: '1px solid #1e2d40',
    borderRadius: '10px',
    padding: '18px 20px',
    marginBottom: '20px',
  },
  heading: {
    fontSize: '0.7rem',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    color: '#475569',
    marginBottom: '14px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px',
  },
  stat: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  dot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    flexShrink: 0,
  },
  statValue: {
    fontSize: '1.1rem',
    fontWeight: 700,
    fontFamily: 'monospace',
    color: '#e2e8f0',
  },
  statLabel: {
    fontSize: '0.7rem',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
};
