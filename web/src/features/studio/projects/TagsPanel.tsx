import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { projects, type Box, type TagDef, type TagPage } from '../../../../../shared/contract/projects.ts';
import { call, contentUrl } from '../../../api.ts';
import { msg } from '../../../ui.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import { cx } from '../../../ui/cx.ts';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import boxes from '../../record/FaceBoxes.module.css';
import styles from './projects.module.css';

const MIN = 0.01;
const STEP = 100;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const fit = (b: Box): Box => {
  const w = clamp(b.w, MIN, 1);
  const h = clamp(b.h, MIN, 1);
  return { x: clamp(b.x, 0, 1 - w), y: clamp(b.y, 0, 1 - h), w, h };
};
const place = (b: Box): ReturnType<typeof cssVars> =>
  cssVars({ '--x': `${b.x * 100}%`, '--y': `${b.y * 100}%`, '--w': `${b.w * 100}%`, '--h': `${b.h * 100}%` });
const needsPerson = (p: TagPage): boolean => p.missing.length > 0 || p.values.some((v) => v.problems.length > 0);

/** The Tags tab: for each page of the project, its tags with the value, the page it came from and the box on the page picture. */
export function TagsPanel({ projectId, onSettings }: { projectId: string; onSettings: () => void }): ReactNode {
  const q = useResource(() => call(projects.tags, {}, { id: projectId }), `project-tags-${projectId}`);
  const [open, setOpen] = useState<{ fileId: string; page: number } | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [shown, setShown] = useState(STEP);
  return (
    <Status q={q} rows={5}>
      {(d) => {
        const current = open ? d.pages.find((p) => p.fileId === open.fileId && p.page === open.page) : undefined;
        const list = onlyProblems ? d.pages.filter(needsPerson) : d.pages;
        return (
          <>
            <NotConnected what="Finding tags by itself" why={d.engine.reason} />
            {d.tags.length === 0 ? (
              <Panel title="Tags">
                <p className={kit.empty}>This project has no tags yet.</p>
                <Button variant="ghost" size="sm" onClick={onSettings}>
                  Add tags in Settings
                </Button>
              </Panel>
            ) : current ? (
              <PageEditor
                key={`${current.fileId}-${current.page}`}
                projectId={projectId}
                page={current}
                tags={d.tags}
                canEdit={d.may.edit}
                onClose={() => setOpen(null)}
                onSaved={q.reload}
              />
            ) : (
              <Panel
                title="Tags on each page"
                aside={<Chip tone="teal">{d.version ? `Settings version ${d.version}` : 'Settings not saved yet'}</Chip>}
              >
                <label className={styles.pick}>
                  <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} />
                  <span>Only pages that need a person</span>
                </label>
                {list.length === 0 ? (
                  <p className={kit.empty}>{onlyProblems ? 'No page needs a person.' : 'No files in this project yet.'}</p>
                ) : (
                  <div className={kit.tableWrap}>
                    <table className={kit.table}>
                      <caption className={kit.cap}>Tags on each page of the project</caption>
                      <thead>
                        <tr>
                          <th scope="col">File and page</th>
                          {d.tags.map((t) => (
                            <th scope="col" key={t.name}>
                              {t.name}
                            </th>
                          ))}
                          <th scope="col">
                            <span className={styles.srOnly}>Open</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.slice(0, shown).map((p) => (
                          <tr key={`${p.fileId}-${p.page}`}>
                            <th scope="row">
                              {p.fileName}, page {p.page}
                            </th>
                            {d.tags.map((t) => {
                              const v = p.values.find((x) => x.tag === t.name);
                              const missing = p.missing.some((m) => m.tag === t.name);
                              return (
                                <td key={t.name}>
                                  {missing ? (
                                    <Chip tone="amber">Missing</Chip>
                                  ) : v ? (
                                    <span className={styles.tagCell}>
                                      {v.value || <i>No value</i>}
                                      {v.box ? <Chip>Box on page</Chip> : null}
                                      {v.problems.length ? (
                                        <Chip tone="red">{v.problems.length === 1 ? '1 problem' : `${v.problems.length} problems`}</Chip>
                                      ) : null}
                                    </span>
                                  ) : (
                                    <span className={kit.mutInline}>Not filled in</span>
                                  )}
                                </td>
                              );
                            })}
                            <td>
                              <Button variant="ghost" size="sm" onClick={() => setOpen({ fileId: p.fileId, page: p.page })}>
                                Open
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {list.length > shown ? (
                  <Button variant="ghost" size="sm" onClick={() => setShown(shown + STEP)}>
                    Show more pages
                  </Button>
                ) : null}
                {d.more ? <p className={kit.mutInline}>{d.more} more pages are not listed here because the list is long.</p> : null}
              </Panel>
            )}
          </>
        );
      }}
    </Status>
  );
}

interface Draft {
  value: string;
  box: Box | null;
}

/** One page: its picture with the boxes, and each tag with its value. A person types a value and draws where on the page it is. */
function PageEditor({
  projectId,
  page,
  tags,
  canEdit,
  onClose,
  onSaved,
}: {
  projectId: string;
  page: TagPage;
  tags: readonly TagDef[];
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}): ReactNode {
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      tags.map((t) => {
        const v = page.values.find((x) => x.tag === t.name);
        return [t.name, { value: v?.value ?? '', box: v?.box ?? null }];
      }),
    ),
  );
  const [drawFor, setDrawFor] = useState<string>(tags[0]?.name ?? '');
  const [saving, setSaving] = useState('');
  const [said, setSaid] = useState<Record<string, { problems: string[]; error: string; saved: boolean }>>({});
  const start = useRef<{ x: number; y: number } | null>(null);
  const draftOf = (t: string): Draft => drafts[t] ?? { value: '', box: null };
  const put = (t: string, d: Partial<Draft>): void => setDrafts((all) => ({ ...all, [t]: { ...draftOf(t), ...d } }));
  const drawing = canEdit && page.picture && drawFor !== '';

  const at = (e: PointerEvent<HTMLDivElement>): { x: number; y: number } => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) };
  };
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (!drawing || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = at(e);
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const a = start.current;
    if (!a) return;
    const b = at(e);
    put(drawFor, { box: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) } });
  };
  const up = (): void => {
    if (!start.current) return;
    start.current = null;
    const b = draftOf(drawFor).box;
    // a click with no drag leaves no box
    put(drawFor, { box: b && b.w >= MIN && b.h >= MIN ? fit(b) : null });
  };
  const nudge = (e: KeyboardEvent<HTMLDivElement>, t: string): void => {
    const d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key];
    const b = draftOf(t).box;
    if (!d || !b) return;
    e.preventDefault();
    const [dx = 0, dy = 0] = d;
    put(t, { box: fit(e.shiftKey ? { ...b, w: b.w + dx, h: b.h + dy } : { ...b, x: b.x + dx, y: b.y + dy }) });
  };
  const save = async (t: string): Promise<void> => {
    const d = draftOf(t);
    setSaving(t);
    try {
      const r = await call(
        projects.saveTag,
        { fileId: page.fileId, page: page.page, tag: t, value: d.value, box: d.box },
        { id: projectId },
      );
      setSaid((s) => ({ ...s, [t]: { problems: r.problems, error: '', saved: true } }));
      onSaved();
    } catch (e) {
      setSaid((s) => ({ ...s, [t]: { problems: [], error: msg(e), saved: false } }));
    }
    setSaving('');
  };

  return (
    <Panel
      title={`${page.fileName}, page ${page.page}`}
      aside={
        <Button variant="ghost" size="sm" icon="x" onClick={onClose}>
          Back to all pages
        </Button>
      }
    >
      <div className={styles.tagEditor}>
        {page.picture ? (
          <div>
            <div
              className={boxes.frame}
              data-draw={drawing ? '' : undefined}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            >
              <img className={boxes.pic} src={contentUrl(page.fileId)} alt={`${page.fileName}, page ${page.page}`} draggable={false} />
              {tags.map((t) => {
                const b = draftOf(t.name).box;
                if (!b) return null;
                const mine = t.name === drawFor && canEdit;
                return (
                  <div
                    key={t.name}
                    className={cx(boxes.box, mine && boxes.draft)}
                    style={place(b)}
                    tabIndex={mine ? 0 : undefined}
                    role={mine ? 'img' : undefined}
                    aria-label={mine ? `The box for ${t.name}. Arrow keys move it; Shift and an arrow key change its size.` : undefined}
                    aria-hidden={mine ? undefined : true}
                    onKeyDown={(e) => nudge(e, t.name)}
                  >
                    <span className={boxes.tagName}>{t.name}</span>
                  </div>
                );
              })}
            </div>
            {canEdit ? (
              <p className={kit.mutInline}>
                Drawing the box for <b>{drawFor}</b>: drag on the page where its value is written.
                {draftOf(drawFor).box ? null : (
                  <>
                    {' '}
                    <Button
                      variant="quiet"
                      size="sm"
                      icon="plus"
                      onClick={() => put(drawFor, { box: { x: 0.35, y: 0.35, w: 0.3, h: 0.08 } })}
                    >
                      Add a box with the keyboard
                    </Button>
                  </>
                )}
              </p>
            ) : null}
          </div>
        ) : (
          <p className={kit.mutInline}>
            This file is not a picture, so its page cannot be shown here to draw on. Values can still be typed. Open the file to read the
            page.
          </p>
        )}
        <ul className={styles.rows}>
          {tags.map((t) => {
            const d = draftOf(t.name);
            const r = said[t.name];
            const stored = page.values.find((v) => v.tag === t.name);
            const problems = r ? r.problems : (stored?.problems ?? []);
            const missing = page.missing.find((m) => m.tag === t.name);
            const id = `tag-${page.fileId}-${page.page}-${t.name}`;
            return (
              <li key={t.name} className={cx(styles.tagRow, t.name === drawFor && styles.tagRowOn)}>
                <label className={styles.setField} htmlFor={id}>
                  <span>
                    {t.name}
                    {t.required ? ' (must be filled in)' : ''}
                  </span>
                </label>
                <input
                  id={id}
                  value={d.value}
                  maxLength={300}
                  readOnly={!canEdit}
                  aria-describedby={problems.length || (missing && !r) ? `${id}-p` : undefined}
                  onFocus={() => setDrawFor(t.name)}
                  onChange={(e) => put(t.name, { value: e.target.value })}
                />
                {canEdit ? (
                  <span className={styles.tagButtons}>
                    {page.picture ? (
                      <Button variant="quiet" size="sm" onClick={() => setDrawFor(t.name)} aria-pressed={drawFor === t.name}>
                        {d.box ? 'Draw its box again' : 'Draw its box'}
                      </Button>
                    ) : null}
                    {d.box ? (
                      <Button variant="quiet" size="sm" onClick={() => put(t.name, { box: null })}>
                        Remove the box
                      </Button>
                    ) : null}
                    <Button size="sm" state={saving === t.name ? 'loading' : 'idle'} onClick={() => void save(t.name)}>
                      Save
                    </Button>
                  </span>
                ) : null}
                <div id={`${id}-p`} className={styles.tagNotes} aria-live="polite">
                  {missing && !r ? <p className={styles.warn}>{missing.reason}</p> : null}
                  {problems.map((p) => (
                    <p key={p} className={styles.warn}>
                      {p}
                    </p>
                  ))}
                  {r?.error ? <p className={kit.problemText}>{r.error}</p> : null}
                  {r?.saved && !r.problems.length ? <p className={kit.mutInline}>Saved.</p> : null}
                  {stored && !r ? (
                    <p className={kit.mutInline}>
                      Saved by {stored.by} on {stored.at.slice(0, 10)}, with settings version {stored.version}.
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}
