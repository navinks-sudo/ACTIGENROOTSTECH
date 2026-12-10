import { useMemo, useState, type ReactNode } from 'react';
import { library } from '../../../../shared/contract/library.ts';
import { misc } from '../../../../shared/contract/misc.ts';
import type { z } from 'zod';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { dayText } from '../../format.ts';
import { useLevel } from '../../session.tsx';
import { ErrorState, msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import styles from './Sharing.module.css';

type ShareOut = z.infer<typeof people.shares.out>['shares'][number];
interface Row {
  id: string;
  what: string;
  icon: IconName;
  link: string;
  until: string;
  status: 'Active' | 'Stopped' | 'Ended';
  views: number;
  by: string;
}
const TYPE_ICON: Record<string, IconName> = { person: 'user', file: 'file', tree: 'tree' };
const LINK_WORD: Record<ShareOut['kind'], string> = { family_link: 'Family link', public_page: 'Public page' };
const DID: Record<string, string> = { 'share.created': 'made a link', 'share.revoked': 'stopped a link' };

const statusOf = (s: ShareOut, now: number): Row['status'] =>
  s.revoked ? 'Stopped' : new Date(s.expires).getTime() < now ? 'Ended' : 'Active';
const tone = (s: Row['status']): 'ok' | 'neutral' | 'amber' => (s === 'Active' ? 'ok' : s === 'Stopped' ? 'amber' : 'neutral');

/** Sharing: the links you made (a family link or a public page), what each one opens, until when, and how often it was used. Make one, or stop one. */
export function SharingPage(): ReactNode {
  const level = useLevel();
  const may = level(142);
  const canMake = may === 'Full' || may === 'Limited';
  const q = useData(async () => {
    const [shares, who, files, did] = await Promise.all([
      call(people.shares),
      call(people.list, { limit: 200, offset: 0 }).catch(() => null),
      call(library.files, { limit: 200, offset: 0 }).catch(() => null),
      call(misc.history, { limit: 5, offset: 0, q: 'share.' }).catch(() => null),
    ]);
    return { shares: shares.shares, people: who?.people ?? [], files: files?.files ?? [], did: did?.rows ?? [] };
  }, 'sharing');
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ShareOut['kind']>('family_link');
  const [target, setTarget] = useState<'person' | 'file' | 'tree'>('tree');
  const [pick, setPick] = useState('');
  const [days, setDays] = useState(14);
  const [made, setMade] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [picked, setPicked] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const rows = useMemo<Row[]>(() => {
    const d = q.data;
    if (!d) return [];
    const now = Date.now();
    return d.shares.map((s) => {
      const person = s.targetType === 'person' ? d.people.find((p) => p.id === s.targetId) : undefined;
      const file = s.targetType === 'file' ? d.files.find((f) => f.id === s.targetId) : undefined;
      const status = statusOf(s, now);
      return {
        id: s.id,
        what:
          s.targetType === 'tree'
            ? 'The family tree'
            : person
              ? person.masked
                ? 'Private person'
                : person.name
              : (file?.name ?? 'Something that is no longer here'),
        icon: TYPE_ICON[s.targetType] ?? 'share',
        link: LINK_WORD[s.kind],
        until: dayText(s.expires),
        status,
        views: s.views,
        by: s.createdBy,
      };
    });
  }, [q.data]);

  const make = async (): Promise<void> => {
    setFailed(null);
    setMade(null);
    setBusy('loading');
    try {
      const r = await call(people.addShare, { kind, targetType: target, targetId: target === 'tree' ? 'tree' : pick, days });
      // The server gives the whole address; keep the part from /s/ on, under the address this browser is using.
      setMade(window.location.origin + r.link.slice(r.link.lastIndexOf('/s/')));
      setBusy('success');
      q.reload();
      window.setTimeout(() => setBusy('idle'), 1400);
    } catch (e) {
      setFailed(msg(e));
      setBusy('idle');
    }
  };
  const stop = async (id: string): Promise<void> => {
    setFailed(null);
    try {
      await call(people.revokeShare, undefined, { id });
      setPicked(null);
      q.reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };
  const copy = (text: string): void => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const stopButton = (r: Row): ReactNode =>
    r.status === 'Active' && canMake ? (
      <Button size="sm" variant="ghost" icon="x" onClick={() => void stop(r.id)}>
        Stop sharing
      </Button>
    ) : null;
  const columns: readonly Column<Row>[] = [
    {
      id: 'what',
      header: 'What',
      cell: (r) => (
        <span className={styles.name}>
          <Icon name={r.icon} size={18} />
          <b>{r.what}</b>
        </span>
      ),
      sortValue: (r) => r.what,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'link', header: 'Kind', cell: (r) => r.link, sortValue: (r) => r.link, phoneHidden: true },
    { id: 'until', header: 'Until', cell: (r) => r.until, sortValue: (r) => r.until },
    { id: 'status', header: 'Now', cell: (r) => <Chip tone={tone(r.status)}>{r.status}</Chip>, sortValue: (r) => r.status },
    {
      id: 'views',
      header: 'Times opened',
      cell: (r) => r.views,
      sortValue: (r) => r.views,
      sortWords: ['fewest first', 'most first'],
      align: 'end',
      phoneHidden: true,
    },
    { id: 'stop', header: 'Actions', cell: stopButton },
  ];
  const chosen = rows.find((r) => r.id === picked);
  const shareable = {
    people: (q.data?.people ?? []).filter((p) => !p.masked && !p.living),
    files: (q.data?.files ?? []).filter((f) => f.living === 'no' || f.living === 'opened'),
  };

  return (
    <div>
      <PageHeader
        title="Sharing"
        sub="You choose who sees what. A link never shows anyone who may be alive."
        actions={
          canMake ? (
            <Button icon="share" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
              Share something
            </Button>
          ) : undefined
        }
      />
      {open && canMake ? (
        <form
          className={styles.panel}
          aria-label="Make a link"
          onSubmit={(e) => {
            e.preventDefault();
            void make();
          }}
        >
          <h2>Make a link</h2>
          <div className={styles.form}>
            <label className={styles.field}>
              Kind of link
              <select value={kind} onChange={(e) => setKind(e.target.value === 'public_page' ? 'public_page' : 'family_link')}>
                <option value="family_link">Family link</option>
                {may === 'Limited' ? null : <option value="public_page">Public page</option>}
              </select>
            </label>
            <label className={styles.field}>
              What to share
              <select
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value === 'file' ? 'file' : e.target.value === 'person' ? 'person' : 'tree');
                  setPick('');
                }}
              >
                <option value="tree">The family tree</option>
                <option value="person">One person</option>
                <option value="file">One file</option>
              </select>
            </label>
            {target === 'person' ? (
              <label className={styles.field}>
                Which person
                <select value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Choose a person</option>
                  {shareable.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {target === 'file' ? (
              <label className={styles.field}>
                Which file
                <select value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Choose a file</option>
                  {shareable.files.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className={styles.field}>
              How long it works
              <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {[1, 7, 14, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'day' : 'days'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className={styles.hint}>
            Anyone with the link can look until it ends or you stop it. Only people and files nobody alive is shown in can be shared.
          </p>
          {failed ? (
            <p className={styles.error} role="alert">
              {failed}
            </p>
          ) : null}
          {made ? (
            <div role="status" className={styles.row}>
              <b>Link made. It is shown only now.</b>
              <code className={styles.link}>{made}</code>
              <Button size="sm" variant="ghost" icon="link" onClick={() => copy(made)}>
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          ) : null}
          <div className={styles.row}>
            <Button type="submit" state={busy} disabled={target !== 'tree' && !pick}>
              Make the link
            </Button>
          </div>
        </form>
      ) : null}
      <div className={styles.cols}>
        <div className={styles.main}>
          {failed && !open ? (
            <p className={styles.error} role="alert">
              {failed}
            </p>
          ) : null}
          {q.status === 'error' && q.error ? (
            <ErrorState error={q.error} onRetry={q.reload} />
          ) : (
            <Collection<Row>
              id="sharing"
              label="Links you made"
              items={rows}
              loading={q.status === 'loading' && !q.data}
              defaultView="table"
              getKey={(r) => r.id}
              getLabel={(r) => r.what}
              columns={columns}
              onOpen={(r) => setPicked(r.id)}
              empty={
                <div className={styles.none}>
                  <p>You have not shared anything yet.</p>
                  {canMake ? <Button onClick={() => setOpen(true)}>Share something</Button> : null}
                </div>
              }
              renderCard={(r) => (
                <CollectionCard
                  title={r.what}
                  icon={r.icon}
                  badge={<Chip tone={tone(r.status)}>{r.status}</Chip>}
                  facts={[r.link, `until ${r.until}`, `${r.views} ${r.views === 1 ? 'time' : 'times'} opened`]}
                  actions={stopButton(r)}
                />
              )}
              renderThumb={(r) => (
                <CollectionThumb
                  caption={`${r.what}, until ${r.until}`}
                  icon={r.icon}
                  badge={<Chip tone={tone(r.status)}>{r.status}</Chip>}
                />
              )}
            />
          )}
          {chosen ? (
            <section className={styles.panel} aria-label={`About the link to ${chosen.what}`}>
              <h2>{chosen.what}</h2>
              <p>
                {chosen.link}. Until {chosen.until}. Opened {chosen.views} {chosen.views === 1 ? 'time' : 'times'}. Made by {chosen.by}.
              </p>
              <div className={styles.row}>{stopButton(chosen)}</div>
            </section>
          ) : null}
        </div>
        <aside className={styles.side} aria-label="More about sharing">
          <section className={styles.panel}>
            <h2>Recent activity</h2>
            {q.data && q.data.did.filter((x) => DID[x.what]).length > 0 ? (
              <ul className={styles.activity}>
                {q.data.did
                  .filter((x) => DID[x.what])
                  .map((x) => (
                    <li key={x.seq}>
                      <span>
                        {x.who} {DID[x.what]}
                      </span>
                      <time dateTime={x.at}>{dayText(x.at)}</time>
                    </li>
                  ))}
              </ul>
            ) : (
              <p>Nothing yet. Making or stopping a link shows here.</p>
            )}
          </section>
          <NotConnected title="Guest pass: not connected">
            A pass for a visitor at an event or a library desk is not built yet. Family links and public pages work now.
          </NotConnected>
        </aside>
      </div>
    </div>
  );
}
