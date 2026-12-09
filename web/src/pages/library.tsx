import { Download, FileText, Image as ImageIcon, Trash2, Video, AudioLines } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { admin } from '../../../shared/contract/admin.ts';
import type { FeatureDetail } from '../../../shared/contract/features.ts';
import { library, type FileOut } from '../../../shared/contract/library.ts';
import { misc } from '../../../shared/contract/misc.ts';
import { people } from '../../../shared/contract/people.ts';
import { call, contentUrl } from '../api.ts';
import { ApprovalPending, RequestAccessCard } from '../access.tsx';
import { t } from '../messages.ts';
import { Link } from '../router.tsx';
import { useMe } from '../session.tsx';
import { Button, Card, Field, PageHead, Pill, Segmented, StateView, Switch, TextInput, msg, useData, useToast, when } from '../ui.tsx';

const KIND_ICON = { paper: FileText, photo: ImageIcon, tape: AudioLines, film: Video, text: FileText };
const KINDS = ['', 'paper', 'photo', 'tape', 'film'] as const;
const size = (n: number): string => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Thumb({ f }: { f: FileOut }): ReactNode {
  const I = KIND_ICON[f.kind];
  return (
    <div className="thumb">
      {f.kind === 'photo' || f.kind === 'paper' ? (
        <img src={contentUrl(f.id)} alt={f.name} loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} />
      ) : (
        <I size={32} aria-hidden />
      )}
    </div>
  );
}

export function BrowseBody(): ReactNode {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState(0);
  const [page, setPage] = useState(0);
  const LIMIT = 24;
  const k = KINDS[kind] || undefined;
  const list = useData(
    () => call(library.files, { limit: LIMIT, offset: page * LIMIT, q: q || undefined, kind: k }),
    `${q}|${kind}|${page}`,
  );
  return (
    <div className="stack-lg">
      <Card>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="grow">
            <TextInput
              label={t('browse.find')}
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(0);
              }}
              maxLength={100}
            />
          </div>
          <Segmented
            label={t('browse.kind')}
            options={[t('browse.all'), t('kind.paper'), t('kind.photo'), t('kind.tape'), t('kind.film')]}
            value={kind}
            onChange={(i) => {
              setKind(i);
              setPage(0);
            }}
          />
        </div>
      </Card>
      <StateView
        q={list}
        empty={(d) => d.total === 0}
        emptyText={t('browse.none')}
        emptyAction={
          <Link to="/app/tools/1" className="btn btn--primary">
            {t('shell.add')}
          </Link>
        }
      >
        {(d) => (
          <>
            <p className="mut sm">{t('browse.count', { n: d.total })}</p>
            <ul className="grid3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {d.files.map((f) => (
                <li key={f.id}>
                  <Link to={`/app/files/${f.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <Card className="" flat>
                      <Thumb f={f} />
                      <h3 style={{ marginTop: 8, overflowWrap: 'anywhere' }}>{f.name}</h3>
                      <p className="mut sm">
                        {t(`kind.${f.kind}`)} · {size(f.size)}
                      </p>
                      <div className="row" style={{ gap: 4, marginTop: 4 }}>
                        {f.sample ? <Pill>{t('common.sample')}</Pill> : null}
                        {f.living !== 'no' && f.living !== 'opened' ? <Pill tone="warn">{t(`living.${f.living}`)}</Pill> : null}
                      </div>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="row">
              <Button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                {t('common.prev')}
              </Button>
              <span className="mut sm">{t('common.pageOf', { n: page + 1, of: Math.max(1, Math.ceil(d.total / LIMIT)) })}</span>
              <Button disabled={(page + 1) * LIMIT >= d.total} onClick={() => setPage((p) => p + 1)}>
                {t('common.next')}
              </Button>
            </div>
          </>
        )}
      </StateView>
    </div>
  );
}

export function FilePage({ id }: { id: string }): ReactNode {
  const me = useMe();
  const toast = useToast();
  const q = useData(() => call(library.file, {}, { id }), id);
  const cols = useData(() => call(library.collections).catch(() => ({ collections: [] })), 'cols');
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<{ page: number; text: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const hist = useData(
    () => call(library.history, {}, { id, page }),
    `${id}|${page}|${q.data?.pages.find((p) => p.page === page)?.at ?? ''}`,
  );
  const act = async (f: () => Promise<unknown>, ok: string): Promise<void> => {
    try {
      await f();
      toast(ok);
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <StateView
      q={q}
      rows={6}
      denied={(e) => (
        <>
          <PageHead title={t('file.denied')} />
          <RequestAccessCard error={e} feature={37} />
        </>
      )}
    >
      {(d) => {
        const f = d.file;
        const cur = d.pages.find((p) => p.page === page);
        const text = draft && draft.page === page ? draft.text : (cur?.text ?? '');
        return (
          <div className="stack-lg">
            <PageHead
              title={f.name}
              sub={`${t(`kind.${f.kind}`)} · ${size(f.size)} · ${when(f.created)}`}
              crumbs={<Link to="/app/tools/156">{t('file.all')}</Link>}
              actions={
                <>
                  <a className="btn" href={contentUrl(f.id, false)}>
                    <Download size={16} aria-hidden />
                    {t('file.download')}
                  </a>
                  <Button
                    kind="danger"
                    icon={Trash2}
                    onClick={() => {
                      if (window.confirm(t('file.confirmRemove')))
                        void act(async () => {
                          await call(library.remove, undefined, { id });
                          window.location.assign('/app/tools/156');
                        }, t('file.removed'));
                    }}
                  >
                    {t('file.remove')}
                  </Button>
                </>
              }
            />
            <div className="row">
              {f.sample ? <Pill>{t('common.sample')}</Pill> : null}
              <Pill tone={f.scan === 'clean' ? 'ok' : 'warn'}>{f.scan === 'clean' ? t('upload.scanned') : t('upload.notScanned')}</Pill>
              <Pill tone={f.living === 'no' || f.living === 'opened' ? 'ok' : 'warn'}>{t(`living.${f.living}`)}</Pill>
            </div>
            <div className="cols">
              <Card>
                <div className="thumb" style={{ aspectRatio: 'auto', minHeight: 240 }}>
                  {f.kind === 'tape' ? (
                    <audio controls src={contentUrl(f.id)} aria-label={f.name} />
                  ) : f.kind === 'film' ? (
                    <video controls src={contentUrl(f.id)} style={{ width: '100%' }} aria-label={f.name} />
                  ) : f.kind === 'text' ? (
                    <FileText size={40} aria-hidden />
                  ) : (
                    <img src={contentUrl(f.id)} alt={f.name} style={{ maxWidth: '100%', maxHeight: 640, objectFit: 'contain' }} />
                  )}
                </div>
                <p className="hint" style={{ marginTop: 8 }}>
                  {t('file.originalKept')}
                </p>
              </Card>
              <div className="stack-lg">
                <Card>
                  <h2>{t('file.text')}</h2>
                  <div className="stack">
                    {d.pages.length > 1 ? (
                      <Segmented
                        label={t('file.page')}
                        options={d.pages.map((p) => String(p.page))}
                        value={Math.max(
                          0,
                          d.pages.findIndex((p) => p.page === page),
                        )}
                        onChange={(i) => {
                          setPage(d.pages[i]?.page ?? 1);
                          setDraft(null);
                        }}
                      />
                    ) : null}
                    {cur ? (
                      <p className="row sm">
                        <Pill tone={cur.state === 'checked' ? 'ok' : 'warn'}>
                          {cur.state === 'checked' ? t('file.checked') : t('file.draft')}
                        </Pill>
                        <span className="mut">{when(cur.at)}</span>
                      </p>
                    ) : (
                      <p className="mut">{t('file.noText')}</p>
                    )}
                    <Field label={t('file.typed')} hint={t('file.typedHint')}>
                      {(p) => (
                        <textarea
                          {...p}
                          className="inp"
                          value={text}
                          maxLength={100000}
                          onChange={(e) => setDraft({ page, text: e.target.value })}
                        />
                      )}
                    </Field>
                    <div className="row">
                      <Button
                        kind="primary"
                        disabled={!draft || draft.page !== page}
                        onClick={() =>
                          void act(async () => {
                            await call(library.savePage, { text }, { id, page });
                            setDraft(null);
                          }, t('file.saved'))
                        }
                      >
                        {t('common.save')}
                      </Button>
                      {cur?.state === 'draft' ? (
                        <Button onClick={() => void act(() => call(library.checkPage, {}, { id, page }), t('file.checkedDone'))}>
                          {t('file.check')}
                        </Button>
                      ) : null}
                    </div>
                    {cur?.state === 'draft' ? <p className="hint">{t('file.second')}</p> : null}
                  </div>
                </Card>
                <Card>
                  <h2>{t('file.versions')}</h2>
                  <StateView q={hist} empty={(h) => h.versions.length === 0} emptyText={t('file.noVersions')}>
                    {(h) => (
                      <ol style={{ margin: 0, paddingLeft: 18 }} className="stack">
                        {h.versions.map((v) => (
                          <li key={v.at + v.text}>
                            <span className="mut sm">{when(v.at)}</span>
                            <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{v.text}</p>
                          </li>
                        ))}
                      </ol>
                    )}
                  </StateView>
                </Card>
                <Card>
                  <h2>{t('file.details')}</h2>
                  <div className="stack">
                    <TextInput label={t('file.note')} value={note ?? f.note} onChange={setNote} maxLength={500} />
                    {cols.data && cols.data.collections.length > 0 ? (
                      <Field label={t('file.collection')}>
                        {(p) => (
                          <select
                            {...p}
                            className="inp"
                            value={f.collectionId ?? ''}
                            onChange={(e) =>
                              void act(() => call(library.edit, { collectionId: e.target.value || null }, { id }), t('file.saved'))
                            }
                          >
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
                    {me.baseRole === 'Admin' ? (
                      <Field label={t('file.living')} hint={t('file.livingHint')}>
                        {(p) => (
                          <select
                            {...p}
                            className="inp"
                            value={f.living}
                            onChange={(e) =>
                              void act(
                                () =>
                                  call(
                                    library.living,
                                    {
                                      living:
                                        e.target.value === 'yes'
                                          ? 'yes'
                                          : e.target.value === 'no'
                                            ? 'no'
                                            : e.target.value === 'opened'
                                              ? 'opened'
                                              : 'unsure',
                                    },
                                    { id },
                                  ),
                                t('file.saved'),
                              )
                            }
                          >
                            {(['yes', 'no', 'unsure', 'opened'] as const).map((v) => (
                              <option key={v} value={v}>
                                {t(`living.${v}`)}
                              </option>
                            ))}
                          </select>
                        )}
                      </Field>
                    ) : null}
                    <div>
                      <Button
                        disabled={note === null || note === f.note}
                        onClick={() =>
                          void act(async () => {
                            await call(library.edit, { note: note ?? '' }, { id });
                            setNote(null);
                          }, t('file.saved'))
                        }
                      >
                        {t('common.save')}
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        );
      }}
    </StateView>
  );
}

export function OriginalBody(): ReactNode {
  const list = useData(() => call(library.files, { limit: 100, offset: 0 }), 'orig');
  return (
    <Card>
      <p style={{ marginBottom: 12 }}>{t('original.text')}</p>
      <StateView q={list} empty={(d) => d.total === 0} emptyText={t('browse.none')}>
        {(d) => (
          <div className="scroll-x">
            <table className="tbl stackable">
              <thead>
                <tr>
                  <th>{t('col.name')}</th>
                  <th>{t('col.size')}</th>
                  <th>{t('col.added')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {d.files.map((f) => (
                  <tr key={f.id}>
                    <td data-l={t('col.name')}>
                      <Link to={`/app/files/${f.id}`}>{f.name}</Link>
                    </td>
                    <td data-l={t('col.size')}>{size(f.size)}</td>
                    <td data-l={t('col.added')}>{when(f.created)}</td>
                    <td>
                      <a className="btn btn--sm" href={contentUrl(f.id, false)}>
                        {t('file.download')}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </StateView>
    </Card>
  );
}

export function ExportBody({ d }: { d: FeatureDetail }): ReactNode {
  const [living, setLiving] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'waiting'>('idle');
  const toast = useToast();
  const canLiving = d.can.admin !== 'deny';
  const pv = useData(() => call(misc.exportPreview, { living: living ? '1' : '0' }), String(living));
  const go = async (): Promise<void> => {
    setState('busy');
    try {
      const res = await fetch(`/api/export/all?living=${living ? '1' : '0'}`, { credentials: 'same-origin' });
      if (res.status === 202) return setState('waiting');
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => null);
        throw new Error(
          typeof body === 'object' && body && 'error' in body && typeof body.error === 'string' ? body.error : t('err.generic'),
        );
      }
      // shortcut: the zip is held in memory before saving, fine up to a few hundred MB; stream to disk (File System Access API) when archives grow.
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'actigen-export.zip';
      a.click();
      URL.revokeObjectURL(url);
      toast(t('export.done'));
      setState('idle');
    } catch (e) {
      toast(e instanceof Error ? e.message : t('err.generic'));
      setState('idle');
    }
  };
  return (
    <Card>
      <h2>{t('export.title')}</h2>
      <div className="stack">
        <p>{t('export.text')}</p>
        <StateView q={pv}>
          {(p) => (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>{t('export.files', { n: p.files })}</li>
              <li>{t('export.people', { n: p.people })}</li>
              <li>{t('export.pages', { n: p.pages })}</li>
              <li>{t('export.size', { size: size(p.bytes) })}</li>
              {p.leftOut > 0 ? <li>{t('export.leftOut', { n: p.leftOut })}</li> : null}
            </ul>
          )}
        </StateView>
        {canLiving ? <Switch label={t('gedcom.living')} on={living} onChange={setLiving} /> : null}
        {state === 'waiting' ? <ApprovalPending approver={d.cls.approver} onChange={() => setState('idle')} /> : null}
        <div>
          <Button kind="primary" icon={Download} loading={state === 'busy'} onClick={() => void go()}>
            {d.can.export === 'request' ? t('export.ask') : t('export.button')}
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function ItemsBody({ d }: { d: FeatureDetail }): ReactNode {
  const n = d.feature.no;
  const q = useData(() => call(people.items, {}, { n }), n);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const toast = useToast();
  const act = async (f: () => Promise<unknown>): Promise<void> => {
    try {
      await f();
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <>
      <Card>
        <h2>{t('items.add')}</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void act(async () => {
              await call(people.addItem, { title, body }, { n });
              setTitle('');
              setBody('');
            });
          }}
        >
          <TextInput label={t('items.title')} value={title} onChange={setTitle} maxLength={200} required />
          <Field label={t('items.body')}>
            {(p) => <textarea {...p} className="inp" value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />}
          </Field>
          <div>
            <Button kind="primary" type="submit" disabled={!title.trim()}>
              {t('common.add')}
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <StateView q={q} empty={(x) => x.items.length === 0} emptyText={t('items.none')}>
          {(x) => (
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {x.items.map((i) => (
                <li key={i.id} className="card card--flat">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <b>{i.title}</b>
                    <Pill tone={i.state === 'done' ? 'ok' : i.state === 'archived' ? 'mut' : 'warn'}>
                      {t(`items.${i.state === 'done' ? 'done' : i.state === 'archived' ? 'archived' : 'open'}`)}
                    </Pill>
                  </div>
                  {i.body ? <p style={{ whiteSpace: 'pre-wrap' }}>{i.body}</p> : null}
                  <p className="mut sm">{when(i.created)}</p>
                  <div className="row">
                    {i.state !== 'done' ? (
                      <Button size="sm" onClick={() => void act(() => call(people.setItem, { state: 'done' }, { n, id: i.id }))}>
                        {t('items.markDone')}
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => void act(() => call(people.setItem, { state: 'open' }, { n, id: i.id }))}>
                        {t('items.reopen')}
                      </Button>
                    )}
                    {i.state !== 'archived' ? (
                      <Button
                        size="sm"
                        kind="quiet"
                        onClick={() => void act(() => call(people.setItem, { state: 'archived' }, { n, id: i.id }))}
                      >
                        {t('items.archive')}
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      kind="quiet"
                      icon={Trash2}
                      onClick={() => void act(() => call(people.removeItem, undefined, { n, id: i.id }))}
                    >
                      {t('common.remove')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </StateView>
      </Card>
    </>
  );
}

export function HistoryBody(): ReactNode {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const LIMIT = 25;
  const h = useData(() => call(misc.history, { limit: LIMIT, offset: page * LIMIT, q: q || undefined }), `${q}|${page}`);
  return (
    <Card>
      <TextInput
        label={t('history.find')}
        value={q}
        onChange={(v) => {
          setQ(v);
          setPage(0);
        }}
        maxLength={60}
      />
      <StateView q={h} empty={(d) => d.total === 0} emptyText={t('history.none')}>
        {(d) => (
          <>
            <div className="scroll-x">
              <table className="tbl stackable">
                <thead>
                  <tr>
                    <th>{t('col.when')}</th>
                    <th>{t('col.who')}</th>
                    <th>{t('col.what')}</th>
                    <th>{t('col.about')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((r) => (
                    <tr key={r.seq}>
                      <td data-l={t('col.when')}>{when(r.at)}</td>
                      <td data-l={t('col.who')}>{r.who}</td>
                      <td data-l={t('col.what')}>{r.what}</td>
                      <td data-l={t('col.about')}>{r.target}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row">
              <Button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                {t('common.prev')}
              </Button>
              <span className="mut sm">{t('common.pageOf', { n: page + 1, of: Math.max(1, Math.ceil(d.total / LIMIT)) })}</span>
              <Button disabled={(page + 1) * LIMIT >= d.total} onClick={() => setPage((p) => p + 1)}>
                {t('common.next')}
              </Button>
            </div>
          </>
        )}
      </StateView>
    </Card>
  );
}

export function SpaceBody(): ReactNode {
  const q = useData(() => call(misc.space), 'space');
  const bar = (used: number, max: number): ReactNode => (
    <div className="bar" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={max}>
      <i style={{ width: `${max ? Math.min(100, (used / max) * 100) : 0}%` }} />
    </div>
  );
  return (
    <StateView q={q}>
      {(d) => (
        <>
          <Card>
            <h2>
              {d.name} {d.sample ? <Pill>{t('common.sample')}</Pill> : null}
            </h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>{t('space.files', { n: d.counts.files })}</li>
              <li>{t('space.people', { n: d.counts.people })}</li>
              <li>{t('space.collections', { n: d.counts.collections })}</li>
              <li>{t('space.shares', { n: d.counts.shares })}</li>
            </ul>
          </Card>
          <Card>
            <h2>{t('space.usage')}</h2>
            <div className="stack">
              <div>
                <p>{t('space.usedFiles', { used: d.usage.usedFiles, max: d.usage.limitFiles })}</p>
                {bar(d.usage.usedFiles, d.usage.limitFiles)}
              </div>
              <div>
                <p>{t('space.usedBytes', { used: size(d.usage.usedBytes), max: size(d.usage.limitBytes) })}</p>
                {bar(d.usage.usedBytes, d.usage.limitBytes)}
              </div>
            </div>
          </Card>
          <Card>
            <h2>{t('space.members')}</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {d.members.map((m) => (
                <li key={m.id}>
                  {m.name} <span className="mut">· {m.roleLabel}</span>
                </li>
              ))}
            </ul>
            <p className="hint" style={{ marginTop: 8 }}>
              <Link to="/admin/users/invite">{t('space.invite')}</Link>
            </p>
          </Card>
        </>
      )}
    </StateView>
  );
}

export function QueueBody(): ReactNode {
  const q = useData(() => call(admin.queue), 'queue');
  return (
    <Card>
      <StateView q={q} empty={(d) => d.items.length === 0} emptyText={t('queue.none')}>
        {(d) => (
          <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {d.items.map((i) => (
              <li key={`${i.kind}${i.id}`} className="row" style={{ justifyContent: 'space-between' }}>
                <span>
                  <Pill tone="warn">{t(`queue.${i.kind}`)}</Pill> {i.title} <span className="mut sm">· {when(i.at)}</span>
                  {i.mine ? <span className="mut sm"> · {t('queue.mine')}</span> : null}
                </span>
                <Link
                  className="btn btn--sm"
                  to={
                    i.kind === 'page' && i.fileId
                      ? `/app/files/${i.fileId}`
                      : i.kind === 'request'
                        ? '/admin/requests'
                        : `/app/tools/${i.featureNo}`
                  }
                >
                  {t('queue.open')}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </StateView>
      <p className="hint" style={{ marginTop: 12 }}>
        {t('queue.rule')}
      </p>
    </Card>
  );
}
