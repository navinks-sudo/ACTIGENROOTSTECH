import { Copy, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { library } from '../../../shared/contract/library.ts';
import { people } from '../../../shared/contract/people.ts';
import { call } from '../api.ts';
import { label, t } from '../messages.ts';
import { Link } from '../router.tsx';
import { Banner, Button, Card, Field, PageHead, Pill, StateView, msg, useData, useToast, when } from '../ui.tsx';
import { PersonSelect, usePeople } from './people.tsx';

export function ShareBody(): ReactNode {
  const q = useData(() => call(people.shares), 'shares');
  const all = usePeople();
  const files = useData(() => call(library.files, { limit: 100, offset: 0 }), 'sharefiles');
  const toast = useToast();
  const [kind, setKind] = useState<'family_link' | 'public_page'>('family_link');
  const [target, setTarget] = useState<'person' | 'file' | 'tree'>('person');
  const [id, setId] = useState('');
  const [days, setDays] = useState(14);
  const [link, setLink] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const create = async (): Promise<void> => {
    setErr(null);
    setLink(null);
    try {
      const r = await call(people.addShare, { kind, targetType: target, targetId: target === 'tree' ? 'tree' : id, days });
      // The server gives the whole address; keep the part from /s/ on, under the address this browser is using.
      setLink(window.location.origin + r.link.slice(r.link.lastIndexOf('/s/')));
      q.reload();
    } catch (e) {
      setErr(msg(e));
    }
  };
  return (
    <div className="stack-lg">
      <Card>
        <h2>{t('share.new')}</h2>
        <div className="stack">
          <Field label={t('share.kind')}>
            {(p) => (
              <select
                {...p}
                className="inp"
                value={kind}
                onChange={(e) => setKind(e.target.value === 'public_page' ? 'public_page' : 'family_link')}
              >
                <option value="family_link">{t('share.family')}</option>
                <option value="public_page">{t('share.public')}</option>
              </select>
            )}
          </Field>
          <Field label={t('share.what')}>
            {(p) => (
              <select
                {...p}
                className="inp"
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value === 'file' ? 'file' : e.target.value === 'tree' ? 'tree' : 'person');
                  setId('');
                }}
              >
                <option value="person">{t('share.person')}</option>
                <option value="file">{t('share.file')}</option>
                <option value="tree">{t('share.tree')}</option>
              </select>
            )}
          </Field>
          {target === 'person' ? (
            <PersonSelect
              label={t('share.pickPerson')}
              value={id}
              onChange={setId}
              list={all.data?.people.filter((p) => !p.masked) ?? []}
            />
          ) : null}
          {target === 'file' ? (
            <Field label={t('share.pickFile')}>
              {(p) => (
                <select {...p} className="inp" value={id} onChange={(e) => setId(e.target.value)}>
                  <option value="">{t('person.choose')}</option>
                  {files.data?.files.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          ) : null}
          <Field label={t('share.days')}>
            {(p) => (
              <select {...p} className="inp" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {[1, 7, 14, 30, 90].map((d) => (
                  <option key={d} value={d}>
                    {t('request.daysN', { n: d })}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <p className="hint">{t('share.rule')}</p>
          {err ? (
            <Banner tone="bad" live="assertive">
              {err}
            </Banner>
          ) : null}
          {link ? (
            <Banner tone="ok" live="polite">
              <b>{t('share.created')}</b>
              <div className="row">
                <code style={{ overflowWrap: 'anywhere' }}>{link}</code>
                <Button size="sm" icon={Copy} onClick={() => void navigator.clipboard.writeText(link).then(() => toast(t('share.copied')))}>
                  {t('share.copy')}
                </Button>
              </div>
              <p className="sm">{t('share.once')}</p>
            </Banner>
          ) : null}
          <div>
            <Button kind="primary" disabled={target !== 'tree' && !id} onClick={() => void create()}>
              {t('share.make')}
            </Button>
          </div>
        </div>
      </Card>
      <Card>
        <h2>{t('share.list')}</h2>
        <StateView q={q} empty={(d) => d.shares.length === 0} emptyText={t('share.none')}>
          {(d) => (
            <div className="scroll-x">
              <table className="tbl stackable">
                <thead>
                  <tr>
                    <th>{t('col.what')}</th>
                    <th>{t('col.kind')}</th>
                    <th>{t('col.expires')}</th>
                    <th>{t('col.views')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {d.shares.map((s) => (
                    <tr key={s.id}>
                      <td data-l={t('col.what')}>{label(`share.t.${s.targetType}`)}</td>
                      <td data-l={t('col.kind')}>{s.kind === 'public_page' ? t('share.public') : t('share.family')}</td>
                      <td data-l={t('col.expires')}>
                        {when(s.expires)} {s.revoked ? <Pill tone="bad">{t('share.stopped')}</Pill> : null}
                      </td>
                      <td data-l={t('col.views')}>{s.views}</td>
                      <td>
                        {!s.revoked ? (
                          <Button
                            size="sm"
                            kind="quiet"
                            icon={Trash2}
                            onClick={() =>
                              void call(people.revokeShare, undefined, { id: s.id }).then(q.reload, (e: unknown) => toast(msg(e)))
                            }
                          >
                            {t('share.stop')}
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </StateView>
      </Card>
    </div>
  );
}

/** What a person with a link sees: no sign-in, no menu, only what was shared, and never a living person. */
export function PublicShare({ token }: { token: string }): ReactNode {
  const q = useData(() => call(people.openShare, {}, { token }), token);
  return (
    <main className="auth" id="main" style={{ alignItems: 'start' }}>
      <div style={{ width: 'min(820px, 100%)' }} className="stack-lg">
        <img src="/brand/actigen-logo.png" alt="ACTIGEN" style={{ height: 64, width: 'auto' }} />
        <StateView q={q} denied={() => <Banner tone="bad">{t('public.gone')}</Banner>}>
          {(d) => (
            <>
              <PageHead title={d.title} sub={t('public.from', { space: d.spaceName, when: when(d.expires) })} />
              {d.person ? (
                <Card>
                  <h2>{d.person.name}</h2>
                  <p className="mut">{[d.person.born, d.person.died].filter(Boolean).join(' – ')}</p>
                  <p>{d.person.notes}</p>
                </Card>
              ) : null}
              {d.file ? (
                <Card>
                  <h2>{d.file.name}</h2>
                  {d.file.kind === 'photo' || d.file.kind === 'paper' ? (
                    <img src={`/api/s/${token}/file`} alt={d.file.name} style={{ maxWidth: '100%' }} />
                  ) : (
                    <a className="btn" href={`/api/s/${token}/file`}>
                      {t('file.download')}
                    </a>
                  )}
                  <p className="hint">{t('public.noPlace')}</p>
                </Card>
              ) : null}
              {d.answer ? (
                <Card>
                  <h2>{d.answer.question}</h2>
                  <p className="hint">
                    {d.answer.engine === 'none'
                      ? 'A list of what was found in the family files, not written by AI.'
                      : 'A draft written by AI from the family files. Check it before you rely on it.'}
                  </p>
                  <p style={{ whiteSpace: 'pre-wrap' }}>{d.answer.text}</p>
                  {d.answer.sources.length ? (
                    <>
                      <h3>Sources</h3>
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {d.answer.sources.map((s) => (
                          <li key={s.n}>
                            [{s.n}] {s.open ? <a href={`/api/s/${token}/sources/${s.n}`}>{s.title}</a> : s.title}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </Card>
              ) : null}
              {d.people.length ? (
                <Card>
                  <h2>{t('public.tree')}</h2>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {d.people.map((p) => (
                      <li key={p.id}>
                        {p.name} <span className="mut">{[p.born, p.died].filter(Boolean).join(' – ')}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="hint">{t('public.noLiving')}</p>
                </Card>
              ) : null}
              <p className="hint">
                <Link to="/signin">{t('signin.title')}</Link>
              </p>
            </>
          )}
        </StateView>
      </div>
    </main>
  );
}
