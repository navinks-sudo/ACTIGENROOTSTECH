import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { admin, SCOPES, type KeyRow } from '../../../../../shared/contract/admin.ts';
import { label } from '../../../messages.ts';
import { navigate } from '../../../router.tsx';
import { AnimatedButton, Button } from '../../../ui/Button.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Toggle } from '../components/Toggle.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, msg, tableView, useData, useMe, useToast, when } from '../data.ts';
import styles from './admin.module.css';

type Key = z.output<typeof KeyRow>;
const scopeWords = (k: Key): string => k.scopes.map((s) => label(`scope.${s}`)).join(', ');

/** S10-10: keys for other programs, each limited to what you choose. Signing in with a key is not built, so a key opens nothing yet.
 *  `embedded` (S5-16) draws only the list of keys as a side card; "New key" opens the full page where a key is made. */
export function KeysPage({ embedded = false }: { embedded?: boolean } = {}): ReactNode {
  const q = useData(() => call(admin.keys), 'keys');
  const me = useMe();
  const toast = useToast();
  const can = me.platform['apikeys.manage'] === 'Full';
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>([]);
  const [secret, setSecret] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [stopping, setStopping] = useState<Key | null>(null);
  // stopping a key cannot be undone, so it asks first
  const confirmStop = (
    <Dialog
      open={stopping !== null}
      onClose={() => setStopping(null)}
      title={stopping ? `Stop the key ${stopping.name}?` : 'Stop the key?'}
      buttons={
        <>
          <Button variant="ghost" onClick={() => setStopping(null)}>
            Keep the key
          </Button>
          <AnimatedButton
            variant="danger"
            onAction={async () => {
              if (!stopping) return;
              try {
                await call(admin.revokeKey, {}, { id: stopping.id });
              } catch (e) {
                toast(msg(e), { tone: 'bad' });
                throw e;
              }
              setStopping(null);
              toast(`The key ${stopping.name} is stopped.`);
              q.reload();
            }}
          >
            Stop this key
          </AnimatedButton>
        </>
      }
    >
      <p>Any program using this key stops working at once. This cannot be undone; you would need to make a new key.</p>
    </Dialog>
  );
  const make = async (): Promise<void> => {
    setProblem(null);
    try {
      const r = await call(admin.addKey, { name: name.trim(), scopes: SCOPES.filter((s) => scopes.includes(s)) });
      setSecret(r.secret);
      setName('');
      setScopes([]);
      q.reload();
    } catch (e) {
      setProblem(msg(e));
    }
  };
  const stop = (k: Key): ReactNode =>
    k.revoked ? (
      <Chip>Stopped</Chip>
    ) : (
      <Button size="sm" variant="danger" disabled={!can} aria-label={`Stop the key ${k.name}`} onClick={() => setStopping(k)}>
        Stop this key
      </Button>
    );
  const columns: readonly Column<Key>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (k) => (
        <span>
          <b>{k.name}</b>
          <span className={styles.sub}>{k.prefix}…</span>
        </span>
      ),
      sortValue: (k) => k.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'scopes', header: 'What it may do', cell: scopeWords, phoneHidden: true },
    {
      id: 'created',
      header: 'Added',
      cell: (k) => when(k.created),
      sortValue: (k) => k.created,
      sortWords: ['oldest first', 'newest first'],
      phoneHidden: true,
    },
    { id: 'used', header: 'Last used', cell: (k) => (k.lastUsed ? when(k.lastUsed) : 'Never'), sortValue: (k) => k.lastUsed ?? '' },
    { id: 'stop', header: 'Actions', cell: stop },
  ];
  if (embedded)
    return (
      <>
        {confirmStop}
        <Loaded q={q}>
          {(d) => (
            <Card as="section" className={styles.card}>
              <div className={styles.between}>
                <h2 className={styles.h2}>API keys</h2>
                {can ? (
                  <Button size="sm" variant="ghost" icon="plus" onClick={() => navigate('/admin/api-keys')}>
                    New key
                  </Button>
                ) : null}
              </div>
              <Collection<Key>
                id="archive-keys-area"
                label="API keys"
                items={d.keys}
                getKey={(k) => k.id}
                getLabel={(k) => k.name}
                columns={columns}
                defaultView="grid"
                mirrorUrl={false}
                renderCard={(k) => (
                  <CollectionCard
                    icon="key"
                    title={k.name}
                    facts={[
                      scopeWords(k),
                      `${k.prefix}…`,
                      k.revoked ? 'Stopped' : k.lastUsed ? `Last used ${when(k.lastUsed)}` : 'Never used',
                    ]}
                    badge={k.revoked ? 'Stopped' : undefined}
                    actions={stop(k)}
                  />
                )}
                renderThumb={(k) => <CollectionThumb icon="key" caption={k.name} />}
                empty={<p>No keys.</p>}
              />
              <p className={styles.hint}>
                A new key is shown once. Keys never carry more rights than their role. Signing in with a key is not built yet, so a key
                opens nothing for now.
              </p>
            </Card>
          )}
        </Loaded>
      </>
    );
  return (
    <Page title="API keys and scopes" sub="Keys for other programs, each limited to what you choose.">
      {confirmStop}
      <p className={styles.note} role="note">
        <Icon name="alert" size={18} />
        <span>Keys can be made and stopped here. Signing in with a key is not built yet, so a key opens nothing for now.</span>
      </p>
      <div className={styles.split}>
        <Loaded q={q}>
          {(d) => (
            <Card as="section" className={styles.card}>
              <h2 className={styles.h2}>Keys</h2>
              <Collection<Key>
                id="archive-keys"
                label="API keys"
                items={d.keys}
                getKey={(k) => k.id}
                getLabel={(k) => k.name}
                columns={columns}
                defaultView={tableView()}
                renderCard={(k) => (
                  <CollectionCard
                    icon="key"
                    title={k.name}
                    facts={[scopeWords(k), k.revoked ? 'Stopped' : `Added ${when(k.created)}`]}
                    actions={stop(k)}
                  />
                )}
                renderThumb={(k) => <CollectionThumb icon="key" caption={k.name} />}
                empty={<p>No keys.</p>}
              />
            </Card>
          )}
        </Loaded>
        <Card as="section" className={styles.card}>
          <h2 className={styles.h2}>New key</h2>
          <div className={styles.field}>
            <label htmlFor="key-name">What is it for</label>
            <input
              id="key-name"
              className={styles.input}
              value={name}
              maxLength={120}
              disabled={!can}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <fieldset className={styles.scopes}>
            <legend>What it may do</legend>
            {SCOPES.map((s) => (
              <Toggle
                key={s}
                label={label(`scope.${s}`)}
                checked={scopes.includes(s)}
                disabled={!can}
                onChange={(on) => setScopes((x) => (on ? [...x, s] : x.filter((y) => y !== s)))}
              />
            ))}
          </fieldset>
          {secret ? (
            <p className={styles.note} role="status">
              <Icon name="key" size={18} />
              <span>
                <b>The key, shown only now:</b> <code>{secret}</code>
              </span>
            </p>
          ) : null}
          {problem ? (
            <p className={styles.problem} role="alert">
              {problem}
            </p>
          ) : null}
          <div className={styles.actions}>
            <Button icon="plus" disabled={!can || !name.trim() || scopes.length === 0} onClick={() => void make()}>
              Make the key
            </Button>
          </div>
          {can ? null : <p className={styles.hint}>Only an Admin makes or stops keys.</p>}
        </Card>
      </div>
    </Page>
  );
}
