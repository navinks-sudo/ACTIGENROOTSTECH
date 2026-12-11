import { Camera, CheckCircle2, FileUp, XCircle } from 'lucide-react';
import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { library } from '../../../shared/contract/library.ts';
import type { FileOut } from '../../../shared/contract/library.ts';
import { ApiError, call, upload } from '../api.ts';
import { t } from '../messages.ts';
import { Link } from '../router.tsx';
import { Banner, Button, Field, useData } from '../ui.tsx';

type Row = { key: string; file: File; state: 'waiting' | 'sending' | 'done' | 'failed'; pct: number; error?: string; saved?: FileOut };
const size = (n: number): string => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Adds files one at a time. Each file shows its own progress and its own plain reason if it is refused. */
export function UploadPanel({
  onDone,
  feature = 1,
  into = '',
}: {
  /** Called after each round of sending, with the files kept in it and the project or collection they went to. */
  onDone: (saved: FileOut[], collection: string) => void;
  feature?: number;
  /** The project or collection the files go to at first (the person can change it). */
  into?: string;
}): ReactNode {
  const [rows, setRows] = useState<Row[]>([]);
  const [living, setLiving] = useState<'yes' | 'no' | 'unsure'>('unsure');
  const [collection, setCollection] = useState(into);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const cols = useData(() => call(library.collections).catch(() => ({ collections: [] })), 'cols');
  const quota = useData(() => call(library.files, { limit: 1, offset: 0 }), 'quota');
  const patch = (key: string, p: Partial<Row>): void => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const add = (list: FileList | null): void => {
    if (!list) return;
    const next = [...list].map((f, i): Row => ({ key: `${Date.now()}-${i}-${f.name}`, file: f, state: 'waiting', pct: 0 }));
    setRows((r) => [...r, ...next]);
  };
  const start = async (): Promise<void> => {
    setBusy(true);
    const kept: FileOut[] = [];
    for (const r of rows.filter((x) => x.state === 'waiting' || x.state === 'failed')) {
      patch(r.key, { state: 'sending', pct: 0, error: undefined });
      try {
        const saved = await upload(feature, r.file, { living, collection: collection || undefined }, (pct) => patch(r.key, { pct }));
        kept.push(saved);
        patch(r.key, { state: 'done', pct: 100, saved });
      } catch (e) {
        patch(r.key, { state: 'failed', error: e instanceof ApiError ? e.message : t('err.generic') });
      }
    }
    setBusy(false);
    quota.reload();
    onDone(kept, collection);
  };
  const drop = (e: DragEvent): void => {
    e.preventDefault();
    setOver(false);
    add(e.dataTransfer.files);
  };
  const waiting = rows.filter((r) => r.state === 'waiting' || r.state === 'failed').length;
  const q = quota.data?.quota;
  return (
    <div className="stack">
      <div
        className="dz"
        data-over={over ? '1' : '0'}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        <FileUp size={28} aria-hidden />
        <b>{t('upload.drop')}</b>
        <p className="mut sm">{t('upload.kinds')}</p>
        <div className="row">
          <Button onClick={() => input.current?.click()}>{t('upload.choose')}</Button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <Camera size={16} aria-hidden />
            {t('upload.photo')}
            <input
              className="sr"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                add(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <input
          ref={input}
          className="sr"
          type="file"
          multiple
          aria-label={t('upload.choose')}
          tabIndex={-1}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      <Field label={t('upload.living')} hint={t('upload.livingHint')}>
        {(p) => (
          <select
            {...p}
            className="inp"
            value={living}
            onChange={(e) => setLiving(e.target.value === 'yes' ? 'yes' : e.target.value === 'no' ? 'no' : 'unsure')}
          >
            <option value="unsure">{t('upload.unsure')}</option>
            <option value="no">{t('upload.no')}</option>
            <option value="yes">{t('upload.yes')}</option>
          </select>
        )}
      </Field>
      {cols.data && cols.data.collections.length > 0 ? (
        <Field label={t('upload.collection')}>
          {(p) => (
            <select {...p} className="inp" value={collection} onChange={(e) => setCollection(e.target.value)}>
              <option value="">{t('upload.noCollection')}</option>
              {cols.data?.collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}
      {q ? (
        <p className="hint">
          {t('upload.quota', { files: q.usedFiles, limit: q.limitFiles, size: size(q.usedBytes), max: size(q.limitBytes) })}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-live="polite">
          {rows.map((r) => (
            <li key={r.key} className="card card--flat" style={{ padding: 12 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="grow" style={{ overflowWrap: 'anywhere' }}>
                  {r.file.name} <span className="mut sm">({size(r.file.size)})</span>
                </span>
                {r.state === 'done' ? (
                  <span className="pill pill--ok">
                    <CheckCircle2 size={13} aria-hidden />
                    {t('upload.saved')}
                  </span>
                ) : r.state === 'failed' ? (
                  <span className="pill pill--bad">
                    <XCircle size={13} aria-hidden />
                    {t('upload.failed')}
                  </span>
                ) : (
                  <span className="pill pill--mut">{r.state === 'sending' ? `${r.pct}%` : t('upload.waiting')}</span>
                )}
              </div>
              {r.state === 'sending' ? (
                <div
                  className="bar"
                  role="progressbar"
                  aria-valuenow={r.pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  style={{ marginTop: 8 }}
                >
                  <i style={{ width: `${r.pct}%` }} />
                </div>
              ) : null}
              {r.state === 'failed' ? (
                <p className="err" role="alert" style={{ marginTop: 6 }}>
                  {r.error}
                </p>
              ) : null}
              {r.saved ? (
                <p className="sm" style={{ marginTop: 6 }}>
                  <Link to={`/app/files/${r.saved.id}`}>{t('upload.open')}</Link>
                  <span className="mut"> · {r.saved.scan === 'clean' ? t('upload.scanned') : t('upload.notScanned')}</span>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="row">
        <Button kind="primary" loading={busy} disabled={waiting === 0} onClick={() => void start()}>
          {t('upload.start', { n: waiting })}
        </Button>
        {rows.length > 0 && !busy ? (
          <Button kind="quiet" onClick={() => setRows((r) => r.filter((x) => x.state === 'done'))}>
            {t('upload.clear')}
          </Button>
        ) : null}
      </div>
      <Banner tone="teal">{t('upload.noReading')}</Banner>
    </div>
  );
}
