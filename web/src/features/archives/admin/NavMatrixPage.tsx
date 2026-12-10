import type { ReactNode } from 'react';
import type { z } from 'zod';
import { admin } from '../../../../../shared/contract/admin.ts';
import { label } from '../../../messages.ts';
import { Card } from '../../../ui/Card.tsx';
import { Collection, type Column } from '../../../ui/Collection.tsx';
import { CollectionThumb } from '../../../ui/CollectionParts.tsx';
import { Loaded, Page } from '../components/Page.tsx';
import { call, useData } from '../data.ts';
import { RoleChip } from './parts.tsx';
import styles from './admin.module.css';
import mine from './NavMatrixPage.module.css';

type Account = z.output<typeof admin.navMatrix.out>['accounts'][number];
type Row = Account['rows'][number];
const TITLE: Record<Account['account'], string> = {
  individual: 'Individual accounts',
  enterprise: 'Enterprise accounts (Studio)',
  archives: 'Archives accounts (Studio)',
};

/** S10-16: the menu of every role in every kind of account, built by the server with the same rules as a real menu. Nothing is drawn by hand. */
export function NavMatrixPage(): ReactNode {
  const q = useData(() => call(admin.navMatrix), 'nav-matrix');
  return (
    <Page
      title="What each role sees in the menu"
      sub="The menu is built from the role, so a person never sees an item the server would refuse. A direct link to something refused shows a page that says who decides."
      crumbs={[{ label: 'Roles and permissions', to: '/admin/roles' }, { label: 'Menu by role' }]}
    >
      <Loaded q={q}>
        {(d) => (
          <div className={styles.stack}>
            {d.accounts.map((a) => (
              <Group key={a.account} a={a} />
            ))}
            <p className={styles.hint}>
              These are the standard menus. A rule changed for this archive on the roles page is not applied here; use Preview as on that
              page to see it. In an Archives account Operator reads as Staff, Checker as Volunteer and Viewer as Public viewer. Platform
              support has no menu until an Admin opens a pass.
            </p>
          </div>
        )}
      </Loaded>
    </Page>
  );
}

const words = (r: Row, account: string): string[] => r.items.map((i) => label(i.key, account));

function Group({ a }: { a: Account }): ReactNode {
  const columns: readonly Column<Row>[] = [
    { id: 'role', header: 'Role', cell: (r) => <RoleChip name={r.label} />, sortValue: (r) => r.label },
    {
      id: 'opens',
      header: 'Opens on',
      cell: (r) => (r.items[0] ? label(r.items[0].key, a.account) : 'No menu'),
      sortValue: (r) => r.items[0]?.key ?? '',
    },
    { id: 'count', header: 'Items', cell: (r) => String(r.items.length), sortValue: (r) => r.items.length, align: 'end' },
    { id: 'menu', header: 'Menu', cell: (r) => (r.items.length ? words(r, a.account).join(', ') : r.note), phoneHidden: true },
  ];
  return (
    <section aria-labelledby={`nav-${a.account}`}>
      <h2 id={`nav-${a.account}`} className={mine.group}>
        {TITLE[a.account]}
      </h2>
      <Collection<Row>
        id={`nav-matrix-${a.account}`}
        label={`Menus in ${TITLE[a.account]}`}
        items={a.rows}
        getKey={(r) => r.role}
        getLabel={(r) => r.label}
        columns={columns}
        defaultView="grid"
        mirrorUrl={false}
        renderCard={(r) => (
          <Card as="div" className={mine.role}>
            <RoleChip name={r.label} />
            {r.items.length ? (
              <ul className={mine.menu} aria-label={`Menu for ${r.label}`}>
                {words(r, a.account).map((w, i) => (
                  <li key={`${w}-${i}`} data-first={i === 0}>
                    {w}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.hint}>{r.note || 'No menu.'}</p>
            )}
            <p className={styles.hint}>Opens on {r.items[0] ? <b>{label(r.items[0].key, a.account)}</b> : 'no page'}</p>
          </Card>
        )}
        renderThumb={(r) => <CollectionThumb icon="list" caption={`${r.label}: ${r.items.length} items`} />}
      />
    </section>
  );
}
