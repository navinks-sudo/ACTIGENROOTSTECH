import { Download, Link2Off, Lock, Trash2, UserPlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { admin } from '../../../shared/contract/admin.ts';
import type { FeatureDetail } from '../../../shared/contract/features.ts';
import { people, type PersonOut } from '../../../shared/contract/people.ts';
import { call } from '../api.ts';
import { RequestAccessCard } from '../access.tsx';
import { t } from '../messages.ts';
import { Link } from '../router.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { Button as KitButton } from '../ui/Button.tsx';
import { Banner, Button, Card, Field, Empty, PageHead, Pill, StateView, Switch, TextInput, msg, useData, useToast } from '../ui.tsx';

type P = PersonOut;
const life = (p: P): string => (p.masked ? t('person.living') : [p.born, p.died].filter(Boolean).join(' – '));
export const PersonLink = ({ p }: { p: P }): ReactNode => (
  <Link to={`/app/people/${p.id}`}>
    {p.name} {life(p) ? <span className="mut sm">({life(p)})</span> : null}
  </Link>
);
/** Every screen that needs "pick someone" uses this one list. */
export function usePeople(): ReturnType<typeof useData<{ people: P[]; total: number }>> {
  return useData(() => call(people.list, { limit: 200, offset: 0 }), 'people');
}
export function PersonSelect({
  value,
  onChange,
  label,
  list,
  skip,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  list: P[];
  skip?: string;
}): ReactNode {
  return (
    <Field label={label}>
      {(p) => (
        <select {...p} className="inp" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t('person.choose')}</option>
          {list
            .filter((x) => x.id !== skip)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} {life(x) ? `(${life(x)})` : ''}
              </option>
            ))}
        </select>
      )}
    </Field>
  );
}

function AddPerson({ onAdded }: { onAdded: () => void }): ReactNode {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [died, setDied] = useState('');
  const [deceased, setDeceased] = useState(false);
  const [minor, setMinor] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const go = async (e: React.SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setErr(null);
    try {
      await call(people.add, { name, born, died, deceased, minor, notes: '' });
      setName('');
      setBorn('');
      setDied('');
      setDeceased(false);
      setMinor(false);
      toast(t('person.added'));
      onAdded();
    } catch (x) {
      setErr(msg(x));
    }
  };
  return (
    <form className="stack" onSubmit={(e) => void go(e)}>
      <h2>{t('person.add')}</h2>
      <TextInput label={t('person.name')} value={name} onChange={setName} error={err} maxLength={120} required />
      <div className="row">
        <TextInput label={t('person.born')} value={born} onChange={setBorn} hint={t('person.dateHint')} maxLength={40} />
        <TextInput label={t('person.died')} value={died} onChange={setDied} maxLength={40} />
      </div>
      <Switch label={t('person.deceased')} on={deceased} onChange={setDeceased} />
      <Switch label={t('person.minor')} on={minor} onChange={setMinor} />
      <div>
        <Button kind="primary" icon={UserPlus} type="submit" disabled={!name.trim()}>
          {t('person.add')}
        </Button>
      </div>
    </form>
  );
}

export function PeopleList(): ReactNode {
  const [q, setQ] = useState('');
  const list = useData(() => call(people.list, { limit: 100, offset: 0, q: q || undefined }), q);
  return (
    <div className="stack-lg">
      <Card>
        <AddPerson onAdded={list.reload} />
      </Card>
      <Card>
        <TextInput label={t('person.find')} value={q} onChange={setQ} maxLength={100} />
        <StateView q={list} empty={(d) => d.people.length === 0} emptyText={t('person.none')}>
          {(d) => (
            <>
              <p className="mut sm">{t('person.count', { n: d.total })}</p>
              <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
                {d.people.map((p) => (
                  <li key={p.id} className="row" style={{ justifyContent: 'space-between' }}>
                    <PersonLink p={p} />
                    {p.sample ? <Pill>{t('common.sample')}</Pill> : null}
                    {p.masked ? (
                      <Pill tone="warn">
                        <Lock size={11} aria-hidden />
                        {t('person.hidden')}
                      </Pill>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </StateView>
      </Card>
    </div>
  );
}

export function PersonPage({ id }: { id: string }): ReactNode {
  const toast = useToast();
  const q = useData(() => call(people.get, {}, { id }), id);
  const all = usePeople();
  const [other, setOther] = useState('');
  const [kind, setKind] = useState<'parent' | 'partner'>('parent');
  const [year, setYear] = useState('');
  const [title, setTitle] = useState('');
  const [place, setPlace] = useState('');
  const [variant, setVariant] = useState('');
  const act = async (f: () => Promise<unknown>, ok?: string): Promise<void> => {
    try {
      await f();
      if (ok) toast(ok);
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
          <PageHead title={t('person.denied')} />
          <RequestAccessCard error={e} feature={76} />
        </>
      )}
    >
      {(d) => {
        const p = d.person;
        const rel = (title2: string, list: P[]): ReactNode =>
          list.length ? (
            <div>
              <span className="lbl">{title2}</span>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {list.map((x) => (
                  <li key={x.id}>
                    <PersonLink p={x} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null;
        const linkId = (otherId: string): string | undefined => d.links.find((l) => l.fromId === otherId || l.toId === otherId)?.id;
        return (
          <div className="stack-lg">
            <PageHead
              title={p.name}
              sub={life(p)}
              crumbs={<Link to="/app/tools/76">{t('person.all')}</Link>}
              actions={
                <>
                  {p.sample ? <Pill>{t('common.sample')}</Pill> : null}
                  {p.living ? <Pill tone="warn">{p.masked ? t('person.hidden') : t('person.mayLive')}</Pill> : null}
                  {p.minor ? <Pill tone="warn">{t('person.minorTag')}</Pill> : null}
                </>
              }
            />
            {p.masked ? <Banner tone="warn">{t('person.maskedWhy')}</Banner> : null}
            <div className="cols">
              <div className="stack-lg">
                <Card>
                  <h2>{t('person.family')}</h2>
                  <div className="stack">
                    {rel(t('person.parents'), d.parents)}
                    {rel(t('person.partners'), d.partners)}
                    {rel(t('person.children'), d.children)}
                    {!d.parents.length && !d.partners.length && !d.children.length ? <p className="mut">{t('person.noFamily')}</p> : null}
                  </div>
                  {!p.masked ? (
                    <div className="stack" style={{ marginTop: 16 }}>
                      <PersonSelect label={t('person.linkTo')} value={other} onChange={setOther} list={all.data?.people ?? []} skip={id} />
                      <div className="row">
                        <select
                          className="inp"
                          aria-label={t('person.linkKind')}
                          value={kind}
                          style={{ maxWidth: 260 }}
                          onChange={(e) => setKind(e.target.value === 'partner' ? 'partner' : 'parent')}
                        >
                          <option value="parent">{t('person.isParent', { name: p.name })}</option>
                          <option value="partner">{t('person.isPartner', { name: p.name })}</option>
                        </select>
                        <Button
                          disabled={!other}
                          onClick={() =>
                            void act(async () => {
                              await call(people.link, { fromId: id, toId: other, kind });
                              setOther('');
                            }, t('person.linked'))
                          }
                        >
                          {t('person.link')}
                        </Button>
                      </div>
                      {[...d.parents, ...d.partners, ...d.children].map((x) => (
                        <div key={x.id} className="row sm">
                          <span className="grow">{x.name}</span>
                          <Button
                            size="sm"
                            kind="quiet"
                            icon={Link2Off}
                            onClick={() => void act(() => call(people.unlink, undefined, { id: linkId(x.id) ?? '' }), t('person.unlinked'))}
                          >
                            {t('person.unlink')}
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Card>
                <Card>
                  <h2>{t('person.events')}</h2>
                  <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
                    {d.events.map((e) => (
                      <li key={e.id} className="row">
                        <span className="mono">{e.year}</span>
                        <span className="grow">
                          {e.title}
                          {e.place ? <span className="mut"> · {e.place}</span> : null}
                        </span>
                        <Button
                          size="sm"
                          kind="quiet"
                          icon={Trash2}
                          aria-label={t('common.remove')}
                          onClick={() => void act(() => call(people.removeEvent, undefined, { id: e.id }))}
                        />
                      </li>
                    ))}
                    {d.events.length === 0 ? <li className="mut">{t('person.noEvents')}</li> : null}
                  </ul>
                  {!p.masked ? (
                    <div className="row" style={{ alignItems: 'flex-end' }}>
                      <TextInput label={t('person.year')} value={year} onChange={setYear} maxLength={4} />
                      <TextInput label={t('person.eventTitle')} value={title} onChange={setTitle} maxLength={200} />
                      <TextInput label={t('person.place')} value={place} onChange={setPlace} maxLength={200} />
                      <Button
                        disabled={!/^\d{1,4}$/.test(year) || !title.trim()}
                        onClick={() =>
                          void act(async () => {
                            await call(people.addEvent, { year: Number(year), title, place, fileId: null }, { id });
                            setYear('');
                            setTitle('');
                            setPlace('');
                          }, t('person.eventAdded'))
                        }
                      >
                        {t('person.addEvent')}
                      </Button>
                    </div>
                  ) : null}
                </Card>
              </div>
              <div className="stack-lg">
                <Card>
                  <h2>{t('person.spellings')}</h2>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {d.spellings.map((s) => (
                      <li key={s}>
                        {s}{' '}
                        <Button size="sm" kind="quiet" onClick={() => void act(() => call(people.removeSpelling, { variant: s }, { id }))}>
                          {t('common.remove')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                  {d.spellings.length === 0 ? <p className="mut">{t('person.noSpellings')}</p> : null}
                  {!p.masked ? (
                    <div className="row" style={{ alignItems: 'flex-end', marginTop: 8 }}>
                      <TextInput label={t('person.variant')} value={variant} onChange={setVariant} maxLength={120} />
                      <Button
                        disabled={!variant.trim()}
                        onClick={() =>
                          void act(async () => {
                            await call(people.addSpelling, { variant }, { id });
                            setVariant('');
                          })
                        }
                      >
                        {t('common.add')}
                      </Button>
                    </div>
                  ) : null}
                </Card>
                <Card>
                  <h2>{t('person.files')}</h2>
                  {d.files.length ? (
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {d.files.map((f) => (
                        <li key={f.id}>
                          <Link to={`/app/files/${f.id}`}>{f.name}</Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mut">{t('person.noFiles')}</p>
                  )}
                </Card>
                <Card>
                  <h2>{t('person.notes')}</h2>
                  <p style={{ whiteSpace: 'pre-wrap' }}>{p.notes || t('person.noNotes')}</p>
                </Card>
              </div>
            </div>
          </div>
        );
      }}
    </StateView>
  );
}

export function SpellingsBody(): ReactNode {
  const all = usePeople();
  const [id, setId] = useState('');
  return (
    <Card>
      <StateView q={all} empty={(d) => d.people.length === 0} emptyText={t('person.none')}>
        {(d) => (
          <div className="stack">
            <PersonSelect label={t('person.choose')} value={id} onChange={setId} list={d.people} />
            {id ? (
              <Link to={`/app/people/${id}`} className="btn">
                {t('person.openToEdit')}
              </Link>
            ) : (
              <p className="hint">{t('spell.pick')}</p>
            )}
          </div>
        )}
      </StateView>
    </Card>
  );
}

export function TreeBody(): ReactNode {
  const q = useData(() => call(people.tree), 'tree');
  return (
    <StateView
      q={q}
      empty={(d) => d.people.length === 0}
      emptyText={t('tree.empty')}
      emptyAction={
        <Link to="/app/tools/76" className="btn">
          {t('person.add')}
        </Link>
      }
    >
      {(d) => {
        const byId = new Map(d.people.map((p) => [p.id, p]));
        const kids = new Map<string, string[]>();
        const hasParent = new Set<string>();
        const partners = new Map<string, string[]>();
        for (const l of d.links) {
          if (l.kind === 'parent') {
            kids.set(l.fromId, [...(kids.get(l.fromId) ?? []), l.toId]);
            hasParent.add(l.toId);
          } else {
            partners.set(l.fromId, [...(partners.get(l.fromId) ?? []), l.toId]);
            partners.set(l.toId, [...(partners.get(l.toId) ?? []), l.fromId]);
          }
        }
        const seen = new Set<string>();
        const node = (id: string, depth: number): ReactNode => {
          const p = byId.get(id);
          if (!p || seen.has(id) || depth > 40) return null;
          seen.add(id);
          const mates = (partners.get(id) ?? []).map((m) => byId.get(m)).filter((m): m is P => m !== undefined);
          mates.forEach((m) => seen.add(m.id));
          const children = [...new Set([...(kids.get(id) ?? []), ...mates.flatMap((m) => kids.get(m.id) ?? [])])];
          return (
            <li key={id}>
              <Link to={`/app/people/${p.id}`} className="node">
                {p.name} <span className="mut">{life(p)}</span>
              </Link>
              {mates.map((m) => (
                <span key={m.id}>
                  {' '}
                  <span className="mut sm">{t('tree.with')}</span>{' '}
                  <Link to={`/app/people/${m.id}`} className="node">
                    {m.name} <span className="mut">{life(m)}</span>
                  </Link>
                </span>
              ))}
              {children.length ? <ul>{children.map((c) => node(c, depth + 1))}</ul> : null}
            </li>
          );
        };
        const roots = d.people.filter((p) => !hasParent.has(p.id));
        return (
          <div className="stack">
            {d.truncated ? <Banner tone="warn">{t('tree.truncated')}</Banner> : null}
            <div className="tree" role="tree" aria-label={t('tree.label')}>
              <ul>{roots.map((r) => node(r.id, 0))}</ul>
            </div>
          </div>
        );
      }}
    </StateView>
  );
}

export function DuplicatesBody(): ReactNode {
  const q = useData(() => call(people.duplicates), 'dups');
  const toast = useToast();
  // merging cannot be taken back, so it is asked in a window that names both people
  const [ask, setAsk] = useState<{ keep: P; remove: P } | null>(null);
  const merge = async (keep: P, remove: P): Promise<void> => {
    setAsk(null);
    try {
      await call(people.merge, { keep: keep.id, remove: remove.id });
      toast(t('dup.merged'));
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Card>
      <h2>{t('dup.title')}</h2>
      <p className="hint" style={{ marginBottom: 12 }}>
        {t('dup.rule')}
      </p>
      <StateView q={q} empty={(d) => d.pairs.length === 0} emptyText={t('dup.none')}>
        {(d) => (
          <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
            {d.pairs.map((x) => (
              <li key={x.a.id + x.b.id} className="card card--flat">
                <div className="row">
                  <PersonLink p={x.a} />
                  <span className="mut">{t('dup.and')}</span>
                  <PersonLink p={x.b} />
                </div>
                <p className="mut sm">{x.why}</p>
                <div className="row" style={{ marginTop: 8 }}>
                  <Button size="sm" onClick={() => setAsk({ keep: x.a, remove: x.b })}>
                    {t('dup.keep', { name: x.a.name })}
                  </Button>
                  <Button size="sm" onClick={() => setAsk({ keep: x.b, remove: x.a })}>
                    {t('dup.keep', { name: x.b.name })}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </StateView>
      <Dialog
        open={ask !== null}
        onClose={() => setAsk(null)}
        title={ask ? `Merge ${ask.remove.name} into ${ask.keep.name}?` : 'Merge'}
        buttons={
          <>
            <KitButton variant="ghost" onClick={() => setAsk(null)}>
              Keep both
            </KitButton>
            <KitButton variant="danger" onClick={() => ask && void merge(ask.keep, ask.remove)}>
              Merge
            </KitButton>
          </>
        }
      >
        <p>{ask ? t('dup.confirm', { keep: ask.keep.name, remove: ask.remove.name }) : null}</p>
      </Dialog>
    </Card>
  );
}

export function TimelineBody(): ReactNode {
  const q = useData(() => call(people.timeline), 'timeline');
  return (
    <Card>
      <StateView q={q} empty={(d) => d.events.length === 0} emptyText={t('timeline.none')}>
        {(d) => (
          <ol className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {d.events.map((e) => (
              <li key={e.id} className="row" style={{ borderLeft: '2px solid var(--tealln)', paddingLeft: 12 }}>
                <span className="mono" style={{ minWidth: 48 }}>
                  {e.year}
                </span>
                <span>
                  <Link to={`/app/people/${e.personId}`}>{e.personName}</Link> · {e.title}
                  {e.place ? <span className="mut"> · {e.place}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        )}
      </StateView>
      <p className="hint" style={{ marginTop: 12 }}>
        {t('timeline.add')}
      </p>
    </Card>
  );
}

export function PrivacyBody(): ReactNode {
  const q = useData(() => call(admin.privacy), 'privacy');
  const all = usePeople();
  const toast = useToast();
  const [hide, setHide] = useState<string[] | null>(null);
  const save = async (): Promise<void> => {
    try {
      await call(admin.setPrivacy, { hideFrom: hide ?? q.data?.hideFrom ?? [] });
      toast(t('privacy.saved'));
      q.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  const open = async (p: P, opened: boolean): Promise<void> => {
    try {
      await call(people.open, { opened }, { id: p.id });
      all.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <>
      <Card>
        <h2>{t('privacy.title')}</h2>
        <StateView q={q}>
          {(d) => {
            const cur = hide ?? d.hideFrom;
            return (
              <div className="stack">
                <p>{t('privacy.rule', { years: d.livingYears, age: d.minorAge })}</p>
                <p className="lbl">{t('privacy.hideFrom')}</p>
                {d.roles.map((r) => (
                  <Switch key={r} label={r} on={cur.includes(r)} onChange={(v) => setHide(v ? [...cur, r] : cur.filter((x) => x !== r))} />
                ))}
                <div>
                  <Button kind="primary" disabled={hide === null} onClick={() => void save()}>
                    {t('common.save')}
                  </Button>
                </div>
                <p className="hint">{t('privacy.faceAdmin')}</p>
              </div>
            );
          }}
        </StateView>
      </Card>
      <Card>
        <h2>{t('privacy.people')}</h2>
        <StateView q={all} empty={(d) => d.people.filter((p) => p.living).length === 0} emptyText={t('privacy.noLiving')}>
          {(d) => (
            <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
              {d.people
                .filter((p) => p.living || p.opened)
                .map((p) => (
                  <li key={p.id}>
                    <Switch
                      label={t('privacy.openFor', { name: p.masked ? t('person.living') : p.name })}
                      on={p.opened}
                      onChange={(v) => void open(p, v)}
                    />
                  </li>
                ))}
            </ul>
          )}
        </StateView>
      </Card>
    </>
  );
}

export function FaceBody(): ReactNode {
  const all = usePeople();
  const toast = useToast();
  const set = async (p: P, allowed: boolean): Promise<void> => {
    try {
      await call(people.face, { allowed }, { id: p.id });
      all.reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Card>
      <Banner tone="teal">{t('face.rule')}</Banner>
      <StateView q={all} empty={(d) => d.people.length === 0} emptyText={t('person.none')}>
        {(d) => (
          <ul className="stack" style={{ listStyle: 'none', padding: '12px 0 0' }}>
            {d.people.map((p) => (
              <li key={p.id}>
                <Switch label={t('face.allow', { name: p.name })} on={p.facePermission} onChange={(v) => void set(p, v)} />
              </li>
            ))}
          </ul>
        )}
      </StateView>
    </Card>
  );
}

export function GedcomBody({ d }: { d: FeatureDetail }): ReactNode {
  const toast = useToast();
  const [living, setLiving] = useState(false);
  const [text, setText] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const canLiving = d.can.admin !== 'deny';
  const download = async (): Promise<void> => {
    try {
      const r = await call(people.gedcom, { living: living ? '1' : '0' });
      const url = URL.createObjectURL(new Blob([r.text], { type: 'text/plain' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'family-tree.ged';
      a.click();
      URL.revokeObjectURL(url);
      toast(t('gedcom.exported', { n: r.people, left: r.leftOut }));
    } catch (e) {
      toast(msg(e));
    }
  };
  const read = async (f: File | undefined): Promise<void> => {
    if (!f) return;
    if (f.size > 240_000) return setErr(t('gedcom.tooBig'));
    setErr(null);
    setText(await f.text());
  };
  const send = async (): Promise<void> => {
    setErr(null);
    try {
      const r = await call(people.importGedcom, { text });
      setDone(t('gedcom.imported', { people: r.people, links: r.links }));
      setText('');
    } catch (e) {
      setErr(msg(e));
    }
  };
  return (
    <>
      <Card>
        <h2>{t('gedcom.export')}</h2>
        <div className="stack">
          <p>{t('gedcom.exportText')}</p>
          {canLiving ? (
            <Switch label={t('gedcom.living')} on={living} onChange={setLiving} />
          ) : (
            <p className="hint">{t('gedcom.livingOut')}</p>
          )}
          <div>
            <Button kind="primary" icon={Download} onClick={() => void download()}>
              {t('gedcom.download')}
            </Button>
          </div>
        </div>
      </Card>
      <Card>
        <h2>{t('gedcom.import')}</h2>
        <div className="stack">
          {done ? (
            <Banner tone="ok" live="polite">
              {done}
            </Banner>
          ) : null}
          {err ? (
            <Banner tone="bad" live="assertive">
              {err}
            </Banner>
          ) : null}
          <Field label={t('gedcom.file')} hint={t('gedcom.fileHint')}>
            {(p) => <input {...p} type="file" accept=".ged,text/plain" onChange={(e) => void read(e.target.files?.[0])} />}
          </Field>
          <Field label={t('gedcom.paste')}>
            {(p) => <textarea {...p} className="inp mono" value={text} maxLength={240_000} onChange={(e) => setText(e.target.value)} />}
          </Field>
          <div>
            <Button disabled={text.trim().length < 10} onClick={() => void send()}>
              {t('gedcom.importButton')}
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}

export function SearchBody({ initial = '' }: { initial?: string }): ReactNode {
  const [text, setText] = useState(initial);
  const [q, setQ] = useState(initial);
  return (
    <div className="stack-lg">
      <Card>
        <form
          className="row"
          style={{ alignItems: 'flex-end' }}
          onSubmit={(e) => {
            e.preventDefault();
            setQ(text);
          }}
        >
          <div className="grow">
            <TextInput label={t('search.label')} value={text} onChange={setText} maxLength={100} hint={t('search.hint')} />
          </div>
          <Button kind="primary" type="submit" disabled={text.trim().length < 2}>
            {t('search.button')}
          </Button>
        </form>
      </Card>
      <Banner tone="info">
        <b>{t('search.askTitle')}</b> {t('search.askText')}
      </Banner>
      {q.trim().length < 2 ? <Empty text={t('search.start')} /> : <SearchResults q={q} />}
    </div>
  );
}

function SearchResults({ q }: { q: string }): ReactNode {
  const res = useData(() => call(people.search, { q }), q);
  return (
    <StateView q={res} empty={(d) => d.total === 0} emptyText={t('search.none')}>
      {(d) => (
        <div className="stack">
          <p className="mut sm">{t('search.total', { n: d.total })}</p>
          {d.people.length ? (
            <Card>
              <h2>{t('search.people')}</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {d.people.map((p) => (
                  <li key={p.id}>
                    <Link to={`/app/people/${p.id}`}>{p.name}</Link>{' '}
                    <span className="mut sm">
                      {p.born} · {p.why}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {d.files.length ? (
            <Card>
              <h2>{t('search.files')}</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {d.files.map((f) => (
                  <li key={f.id}>
                    <Link to={`/app/files/${f.id}`}>{f.name}</Link> <span className="mut sm">{f.kind}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {d.pages.length ? (
            <Card>
              <h2>{t('search.pages')}</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {d.pages.map((p) => (
                  <li key={`${p.fileId}${p.page}`}>
                    <Link to={`/app/files/${p.fileId}`}>{p.fileName}</Link>{' '}
                    <span className="mut sm">{t('search.page', { n: p.page })}</span>
                    <p className="sm">{p.snippet}</p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {d.events.length ? (
            <Card>
              <h2>{t('search.events')}</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {d.events.map((e) => (
                  <li key={e.id}>
                    <Link to={`/app/people/${e.personId}`}>{e.personName}</Link> · {e.year} · {e.title}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      )}
    </StateView>
  );
}
