// S4-02 "Add anything": the canvas page with a real chooser, a real drop area and real rows. Until someone adds a file the page shows the board's own sample rows.
import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { FileOut } from '../../../shared/contract/library.ts';
import { ApiError, upload } from '../api.ts';
import { hasCls, isEl, kids, Node, parseStyle, textOf, Tree, type El, type Patch } from '../canvasView.tsx';
import { t } from '../messages.ts';
import { Link } from '../router.tsx';
import { BoardPage } from './board.tsx';

type Row = { key: string; file: File; state: 'waiting' | 'sending' | 'done' | 'failed'; pct: number; error?: string; saved?: FileOut };
const size = (n: number): string => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const label = (step: El | undefined): string => ((step?.c ?? []).find((c): c is string => typeof c === 'string') ?? '').trim();

export function AddPage(): ReactNode {
  const [rows, setRows] = useState<Row[]>([]);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const change = (key: string, p: Partial<Row>): void => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));

  const add = (list: FileList | null): void => {
    if (!list || list.length === 0) return;
    const next = [...list].map((f, i): Row => ({ key: `${Date.now()}-${i}-${f.name}`, file: f, state: 'waiting', pct: 0 }));
    setRows((r) => [...r, ...next]);
    void (async () => {
      for (const r of next) {
        change(r.key, { state: 'sending' });
        try {
          const saved = await upload(1, r.file, { living: 'unsure' }, (pct) => change(r.key, { pct }));
          change(r.key, { state: 'done', pct: 100, saved });
        } catch (e) {
          change(r.key, { state: 'failed', error: e instanceof ApiError ? e.message : t('err.generic') });
        }
      }
    })();
  };
  const drop = (e: DragEvent): void => {
    e.preventDefault();
    setOver(false);
    add(e.dataTransfer.files);
  };

  const patch: Patch = (el) => {
    const st = el.a?.style ?? '';
    const isDrop = (k: unknown): boolean => hasCls(k, 'card') && (isEl(k) ? (k.a?.style ?? '') : '').includes('dashed');
    // the two buttons in the drop area
    const words = textOf(el).trim();
    if (el.t === 'a' && words === 'Choose files')
      return (
        <button type="button" className={el.a?.class} onClick={() => file.current?.click()}>
          <Tree nodes={el.c ?? []} />
        </button>
      );
    if (el.t === 'a' && words === 'Use my phone camera')
      return (
        <button type="button" className={el.a?.class} onClick={() => camera.current?.click()}>
          <Tree nodes={el.c ?? []} />
        </button>
      );
    // the drop area takes dropped files
    if (isDrop(el))
      return (
        <div
          className={el.a?.class}
          style={parseStyle(st)}
          data-over={over ? '1' : '0'}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          <Tree nodes={el.c ?? []} patch={patch} />
          <input
            ref={file}
            type="file"
            multiple
            hidden
            aria-label="Choose files"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={camera}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            aria-label="Use my phone camera"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      );
    if (rows.length === 0) return undefined;
    // the rows under the drop area are the person's own files
    if (el.t === 'div' && (el.a?.class ?? '') === 'col' && st === 'gap:14px' && kids(el).some(isDrop)) {
      const sample = kids(el).find((k) => hasCls(k, 'flat'));
      const icon = kids(sample)[0];
      const head = kids(el).find((k) => hasCls(k, 'row') && !hasCls(k, 'card'));
      return (
        <div className={el.a?.class} style={parseStyle(st)}>
          <Node el={kids(el).find(isDrop)} patch={patch} />
          <div className={head?.a?.class}>
            <span className="h5">{t(rows.length === 1 ? 'home.nFilesOne' : 'home.nFiles', { n: rows.length })}</span>
            <span className="sp" />
          </div>
          {rows.map((r) => (
            <div key={r.key} className={sample?.a?.class} style={parseStyle(sample?.a?.style ?? '')}>
              {icon ? <Node el={icon} /> : null}
              <div className="col" style={{ flex: 1, minWidth: 0 }}>
                <div className="row">
                  <span className="b sm">{r.file.name}</span>
                  <span className="sub">{size(r.file.size)}</span>
                  <span className="sp" />
                  <span
                    className={
                      r.state === 'sending' ? 'badge ai' : r.state === 'done' ? 'badge ok' : r.state === 'failed' ? 'badge err' : 'badge'
                    }
                  >
                    {r.state === 'sending' ? 'Working' : r.state === 'done' ? 'Saved' : r.state === 'failed' ? 'Not saved' : 'Waiting'}
                  </span>
                </div>
                {r.error ? (
                  <span className="sub" role="alert" style={{ marginTop: 2 }}>
                    {r.error}
                  </span>
                ) : null}
                {r.state === 'sending' ? (
                  <div className="pbar ai" style={{ marginTop: 6 }}>
                    <i style={{ width: `${r.pct}%` }} />
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      );
    }
    // the card on the right follows the last file
    if (el.t === 'div' && hasCls(el, 'card') && st === 'gap:14px;padding:22px') {
      const [headRow, stepsBox] = kids(el);
      const steps = kids(stepsBox);
      const last = rows[rows.length - 1];
      if (!last) return undefined;
      const icon = (i: number): ReactNode => (steps[i] ? <Node el={kids(steps[i])[0]} /> : null);
      const state = last.state === 'done' ? 'done' : last.state === 'failed' ? 'wait' : 'cur';
      return (
        <div className={el.a?.class} style={parseStyle(st)}>
          <div className={headRow?.a?.class}>
            <span className="h5">{last.file.name}</span>
            <span className="sp" />
            {last.state === 'sending' ? <span className="badge ai dot">Live</span> : null}
          </div>
          <div style={parseStyle(stepsBox?.a?.style ?? '')}>
            <div className={`step ${state}`} style={{ paddingBottom: 20 }}>
              {state === 'done' ? icon(0) : icon(1)}
              {label(steps[0])}
              <span className="sp" />
            </div>
            {steps.slice(1).map((s, i) => (
              <div key={i} className="step" style={parseStyle(s.a?.style ?? '')}>
                {icon(2)}
                {label(s)}
              </div>
            ))}
          </div>
          {last.saved?.kind === 'photo' ? (
            <div className="ph" style={{ aspectRatio: '900/636', position: 'relative' }}>
              <img src={`/api/files/${last.saved.id}/content`} alt="" />
            </div>
          ) : null}
          <span className="sub">Reading, tidying and finding: Not connected.</span>
          {last.saved ? (
            <div className="row" style={{ marginTop: 'auto' }}>
              <Link to={`/app/files/${last.saved.id}`} className="btn sm">
                Open
              </Link>
            </div>
          ) : null}
        </div>
      );
    }
    return undefined;
  };
  return <BoardPage id="S4-02" patch={patch} />;
}
