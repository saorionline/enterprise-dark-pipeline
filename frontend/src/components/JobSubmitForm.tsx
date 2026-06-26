import { useState } from 'react';
import { CreatePipelineJobDto } from 'shared/interfaces';

interface Props { onSubmitted: () => void; }

const SOURCES = ['webhook', 'batch', 'stream', 'manual'] as const;

export function JobSubmitForm({ onSubmitted }: Props) {
  const [form, setForm] = useState<CreatePipelineJobDto>({ source: 'manual', payload: '', priority: 2 });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/pipeline/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error((await res.json()).message ?? 'Request failed');
      setFeedback({ ok: true, msg: 'Job enqueued — watch it process below.' });
      setForm({ source: 'manual', payload: '', priority: 2 });
      onSubmitted();
    } catch (err) {
      setFeedback({ ok: false, msg: `Error: ${(err as Error).message}` });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={styles.form}>
      <h2 style={styles.heading}>Ingest a Pipeline Job</h2>

      <div style={styles.row}>
        <div style={{ flex: 1 }}>
          <label style={styles.label}>Source</label>
          <select
            style={styles.input}
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
          >
            {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div style={{ flex: 0 }}>
          <label style={styles.label}>Priority</label>
          <div style={styles.priorityRow}>
            {([1, 2, 3] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setForm({ ...form, priority: p })}
                style={{
                  ...styles.priorityBtn,
                  background: form.priority === p ? '#1e3a5f' : 'transparent',
                  borderColor: form.priority === p ? '#3b82f6' : '#1e2d40',
                  color: form.priority === p ? '#60a5fa' : '#475569',
                }}
              >
                P{p}
              </button>
            ))}
          </div>
        </div>
      </div>

      <label style={styles.label}>Payload</label>
      <textarea
        style={{ ...styles.input, minHeight: '72px', resize: 'vertical' }}
        value={form.payload}
        onChange={(e) => setForm({ ...form, payload: e.target.value })}
        placeholder='{ "event": "order.created", "id": "abc123" }'
        required
        maxLength={2000}
      />

      <button type="submit" disabled={submitting} style={styles.submit}>
        {submitting ? 'Enqueueing...' : 'Enqueue Job →'}
      </button>

      {feedback && (
        <p style={{ marginTop: '10px', fontSize: '0.8rem', color: feedback.ok ? '#22c55e' : '#ef4444' }}>
          {feedback.msg}
        </p>
      )}
    </form>
  );
}

const styles: Record<string, React.CSSProperties> = {
  form: {
    background: '#0f1520', border: '1px solid #1e2d40',
    borderRadius: '10px', padding: '20px',
    display: 'flex', flexDirection: 'column', gap: '8px',
    marginBottom: '20px',
  },
  heading: { fontSize: '0.9rem', fontWeight: 600, marginBottom: '6px', color: '#e2e8f0' },
  label: { fontSize: '0.72rem', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em' },
  input: {
    background: '#080b12', border: '1px solid #1e2d40',
    borderRadius: '6px', color: '#cbd5e1',
    padding: '8px 10px', fontSize: '0.85rem', width: '100%', outline: 'none',
  },
  row: { display: 'flex', gap: '12px', alignItems: 'flex-end' },
  priorityRow: { display: 'flex', gap: '6px', marginTop: '4px' },
  priorityBtn: {
    padding: '6px 12px', borderRadius: '5px', border: '1px solid',
    cursor: 'pointer', fontFamily: 'monospace', fontSize: '0.8rem',
    fontWeight: 600, transition: 'all 0.15s',
  },
  submit: {
    marginTop: '8px', padding: '10px',
    background: '#1e3a5f', color: '#60a5fa',
    border: '1px solid #2d5a8e', borderRadius: '6px',
    fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
    transition: 'background 0.15s',
  },
};
