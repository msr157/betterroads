import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import { Card, ErrorNote, LoadingNote, ScreenHeader } from '@/components/ui';

type ReferenceStatus = {
  ok: boolean;
  stretchCount: number;
  roadCount?: number;
  placeCount?: number;
  districtWorkCount?: number;
  fieldUnitCount?: number;
  sources: Array<{
    id: string;
    title: string;
    publisher: string;
    url: string;
    pageUrl: string;
    asOf: string;
    retrievedAt: string | null;
    lastStatus: string;
    lastError: string | null;
    rowCount: number;
  }>;
  runs: Array<{
    id: number;
    startedAt: string;
    finishedAt: string | null;
    status: string;
    rowsWritten: number | null;
    error: string | null;
  }>;
};

export default function ReferenceAuthorities({ token, onAuthError }: { token: string; onAuthError: () => void }) {
  const [body, setBody] = useState<ReferenceStatus | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void apiGet<ReferenceStatus>('/api/admin/reference', token)
      .then(setBody)
      .catch((cause: Error) => {
        if (cause.message.toLowerCase().includes('session') || cause.message.includes('401')) onAuthError();
        setError(cause.message);
      });
  }, [token, onAuthError]);

  if (!body && !error) return <LoadingNote label="Loading authority sync…" />;
  if (error && !body) return <ErrorNote message={error} />;
  if (!body) return null;

  const counts: string[] = [
    `${body.stretchCount.toLocaleString('en-IN')} highway schedule rows`,
  ];
  if (body.roadCount != null && body.roadCount > 0) {
    counts.push(`${body.roadCount.toLocaleString('en-IN')} mapped road segments`);
  }
  if (body.placeCount != null && body.placeCount > 0) {
    counts.push(`${body.placeCount.toLocaleString('en-IN')} LGD places`);
  }
  if (body.districtWorkCount != null && body.districtWorkCount > 0) {
    counts.push(`${body.districtWorkCount.toLocaleString('en-IN')} district road work stats`);
  }
  if (body.fieldUnitCount != null && body.fieldUnitCount > 0) {
    counts.push(`${body.fieldUnitCount.toLocaleString('en-IN')} NHAI field units`);
  }

  return (
    <div>
      <ScreenHeader
        title="Road authorities"
        subtitle={`${counts.join(', ')}. Copied from official sources below. Not verified on the ground.`}
      />
      <div className="grid gap-4">
        {body.sources.map((source) => (
          <Card key={source.id} className="p-5">
            <h2 className="text-xl font-bold">{source.title}</h2>
            <p className="mt-2 text-sm text-ink-2">
              {source.publisher}. Statement date {source.asOf}. Last status {source.lastStatus}. {source.rowCount.toLocaleString('en-IN')} rows.
            </p>
            {source.lastError && <p className="mt-2 text-sm text-red-600">{source.lastError}</p>}
            <p className="mt-3 text-sm">
              <a className="underline" href={source.url} target="_blank" rel="noreferrer">Source file</a>
              {' · '}
              <a className="underline" href={source.pageUrl} target="_blank" rel="noreferrer">Publisher page</a>
            </p>
          </Card>
        ))}
        <Card className="p-5">
          <h2 className="mb-3 text-xl font-bold">Nightly fetches</h2>
          {body.runs.length === 0 ? <p className="text-sm text-ink-2">No fetch has been recorded.</p> : (
            <ul className="space-y-2 text-sm">
              {body.runs.map((run) => (
                <li key={run.id}>
                  {new Date(run.startedAt).toLocaleString('en-IN')} · {run.status}
                  {run.rowsWritten != null ? ` · ${run.rowsWritten} rows` : ''}
                  {run.error ? ` · ${run.error}` : ''}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
