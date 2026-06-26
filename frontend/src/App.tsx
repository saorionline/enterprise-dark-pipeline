import { PipelineMetrics } from './components/PipelineMetrics';
import { PipelineDashboard } from './components/PipelineDashboard';
import { JobSubmitForm } from './components/JobSubmitForm';
import { usePipelineStream } from './hooks/usePipelineStream';

export default function App() {
  const { jobs, events, metrics, loading, error, refetchMetrics } = usePipelineStream();

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>Enterprise Dark Pipeline</p>
          <h1 style={styles.title}>Real-Time Data Lifecycle Prototype</h1>
          <p style={styles.subtitle}>React · NestJS · Supabase WAL Replication</p>
        </div>
        <div style={styles.pillars}>
          {['Predictable Architecture', 'SQL Efficiency', 'Lean Realtime'].map((p) => (
            <span key={p} style={styles.pillar}>{p}</span>
          ))}
        </div>
      </header>

      <main style={styles.main}>
        {error && <p style={{ color: '#ef4444', marginBottom: '12px', fontSize: '0.85rem' }}>{error}</p>}

        <PipelineMetrics metrics={metrics} />
        <JobSubmitForm onSubmitted={refetchMetrics} />
        {loading
          ? <p style={{ color: '#334155', textAlign: 'center', padding: '32px' }}>Connecting to WAL stream...</p>
          : <PipelineDashboard jobs={jobs} events={events} />
        }
      </main>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: '1200px', margin: '0 auto', padding: '32px 20px' },
  header: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
    marginBottom: '28px', flexWrap: 'wrap', gap: '16px',
  },
  eyebrow: { fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#3b82f6', marginBottom: '4px' },
  title: { fontSize: '1.6rem', fontWeight: 700, color: '#e2e8f0', lineHeight: 1.2 },
  subtitle: { fontSize: '0.8rem', color: '#334155', fontFamily: 'monospace', marginTop: '4px' },
  pillars: { display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end' },
  pillar: {
    fontSize: '0.65rem', fontFamily: 'monospace', color: '#3b82f6',
    background: '#0a1828', border: '1px solid #1e3a5f',
    padding: '3px 8px', borderRadius: '4px', letterSpacing: '0.06em',
  },
  main: {},
};
