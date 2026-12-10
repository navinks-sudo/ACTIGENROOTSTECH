import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin } from '../../../../../shared/contract/admin.ts';
import { LEVELS, type Level } from '../../../../../shared/schema.ts';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { cx } from '../../../ui/cx.ts';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, tableView, useData, useMe, useToast } from '../data.ts';
import { LevelPill, toLevel } from './parts.tsx';
import styles from './admin.module.css';

type Sharing = z.output<typeof admin.sharing.out>;
type Coll = Sharing['collections'][number];
type Access = Coll['access'][number];

/** S10-04: who can open one collection. Nobody listed means everyone who may see files can see it. */
export function SharingPage(): ReactNode {
  const q = useData(() => call(admin.sharing), 'sharing');
  return (
    <Page
      title="Who can open this collection"
      sub="Give one person more or less access to one collection. A collection role can narrow a space role."
    >
      <Loaded q={q}>{(d) => <Body d={d} reload={q.reload} />}</Loaded>
    </Page>
  );
}

function Body({ d, reload }: { d: Sharing; reload: () => void }): ReactNode {
  const me = useMe();
  const toast = useToast();
  const can = ['Full', 'Limited'].includes(me.platform['spaces.share'] ?? 'Hidden');
  const [pick, setPick] = useState<string | null>(null);
  const [who, setWho] = useState('');
  const [level, setLevel] = useState<Level>('View only');
  const coll = d.collections.find((c) => c.id === pick) ?? d.collections[0];
  const set = async (c: Coll, userId: string, to: Level | null): Promise<void> => {
    try {
      await call(admin.setAccess, { collectionId: c.id, userId, level: to });
      toast(to === null ? 'Access removed.' : 'Saved. The change is written to the audit log.');
      if (to !== null) setWho('');
      reload();
    } catch (e) {
      toast(msg(e));
    }
  };
  if (!coll) return <p className={styles.empty}>No collections yet.</p>;
  const choose = (c: Coll, a: Access): ReactNode => (
    <select
      className={styles.pillSelect}
      aria-label={`Access for ${a.name} to ${c.name}`}
      disabled={!can}
      value={a.level}
      onChange={(e) => void set(c, a.userId, toLevel(e.target.value))}
    >
      {LEVELS.map((l) => (
        <option key={l} value={l}>
          {l}
        </option>
      ))}
    </select>
  );
  const remove = (c: Coll, a: Access): ReactNode => (
    <Button
      size="sm"
      variant="quiet"
      icon="x"
      disabled={!can}
      aria-label={`Remove ${a.name} from ${c.name}`}
      onClick={() => void set(c, a.userId, null)}
    >
      Remove
    </Button>
  );
  const collections: readonly Column<Coll>[] = [
    { id: 'name', header: 'Collection', cell: (c) => <b>{c.name}</b>, sortValue: (c) => c.name, sortWords: ['A to Z', 'Z to A'] },
    { id: 'files', header: 'Items', cell: (c) => String(c.files), sortValue: (c) => c.files, align: 'end' },
    { id: 'who', header: 'Who', cell: (c) => (c.access.length ? `${c.access.length} chosen` : 'Everyone who may see files') },
  ];
  const people: readonly Column<Access>[] = [
    { id: 'name', header: 'Person', cell: (a) => <b>{a.name}</b>, sortValue: (a) => a.name, sortWords: ['A to Z', 'Z to A'] },
    { id: 'level', header: 'Access here', cell: (a) => (can ? choose(coll, a) : <LevelPill level={a.level} />), sortValue: (a) => a.level },
    { id: 'remove', header: 'Actions', cell: (a) => remove(coll, a) },
  ];
  const free = d.members.filter((m) => !coll.access.some((a) => a.userId === m.id));
  return (
    <div className={styles.stack}>
      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>Spaces and collections</h2>
        <Collection<Coll>
          id="archive-sharing-collections"
          label="Collections"
          items={d.collections}
          getKey={(c) => c.id}
          getLabel={(c) => c.name}
          columns={collections}
          defaultView={tableView()}
          mirrorUrl={false}
          onOpen={(c) => (setPick(c.id), setWho(''))}
          renderCard={(c) => (
            <CollectionCard
              icon="layers"
              title={c.name}
              facts={[`${c.files} items`, c.access.length ? `${c.access.length} chosen` : 'Everyone who may see files']}
              badge={c.id === coll.id ? 'Showing' : undefined}
            />
          )}
          renderThumb={(c) => <CollectionThumb icon="layers" caption={c.name} />}
        />
      </Card>
      <Card as="section" className={cx(styles.card, styles.stack)}>
        <h2 className={styles.h2}>{coll.name}</h2>
        {coll.access.length === 0 ? (
          <p className={styles.note}>
            <Icon name="eye" size={18} />
            <span>Everyone who may see files can see this collection. Add a person below to narrow it to the people you choose.</span>
          </p>
        ) : (
          <Collection<Access>
            id="archive-sharing-people"
            label={`People who can open ${coll.name}`}
            items={coll.access}
            getKey={(a) => a.userId}
            getLabel={(a) => a.name}
            columns={people}
            defaultView={tableView()}
            mirrorUrl={false}
            renderCard={(a) => <CollectionCard icon="user" title={a.name} facts={[a.level]} actions={remove(coll, a)} />}
            renderThumb={(a) => <CollectionThumb icon="user" caption={`${a.name}, ${a.level}`} />}
          />
        )}
        {can ? (
          <div className={styles.tools}>
            <div className={styles.field}>
              <label htmlFor="share-who">Person</label>
              <select id="share-who" className={styles.input} value={who} onChange={(e) => setWho(e.target.value)}>
                <option value="">Choose a person</option>
                {free.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="share-level">How much</label>
              <select id="share-level" className={styles.input} value={level} onChange={(e) => setLevel(toLevel(e.target.value))}>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <Button icon="plus" disabled={!who} onClick={() => void set(coll, who, level)}>
              Give access
            </Button>
          </div>
        ) : (
          <p className={styles.hint}>Only an Admin changes who can open a collection.</p>
        )}
      </Card>
    </div>
  );
}
