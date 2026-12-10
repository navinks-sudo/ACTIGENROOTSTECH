import type { ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import type { StudioPerson } from '../../../../../shared/contract/studio.ts';
import { call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { useResource } from '../hooks.ts';
import { Panel } from '../kit/Panel.tsx';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';
import { initialsOf } from './derive.ts';

/** S5-02, Members: who works in this workspace and what each may do with this project. A project with no list of people is open to everyone in the workspace; an Admin can narrow it. */
export function MembersPanel({
  projectId,
  projectName,
  people,
}: {
  projectId: string;
  projectName: string;
  people: readonly StudioPerson[];
}): ReactNode {
  const me = useMe();
  const may = me.platform['spaces.share'] !== undefined && me.platform['spaces.share'] !== 'Hidden';
  // Who is on a project's list is shown only to people who may share; for everyone else the call is not made.
  const sharing = useResource(() => (may ? call(admin.sharing, {}) : Promise.resolve(null)), `studio-sharing-${projectId}`);
  const col = sharing.data?.collections.find((c) => c.id === projectId);
  const listed = col && col.access.length > 0 ? col.access : null;
  const access = (p: StudioPerson): string => {
    if (!may || !sharing.data) return 'Set by the role';
    if (!listed) return 'Everyone in the workspace';
    const hit = listed.find((a) => a.userId === p.id);
    return hit ? hit.level : p.roleLabel === 'Admin' ? 'Full (Admin)' : 'No access';
  };
  const columns: Column<StudioPerson>[] = [
    {
      id: 'name',
      header: 'Person',
      sortValue: (p) => p.name,
      cell: (p) => (
        <span className={layout.who}>
          <span className={layout.avatar} aria-hidden="true">
            {initialsOf(p.name)}
          </span>
          <b>{p.name}</b>
        </span>
      ),
    },
    { id: 'role', header: 'Role', sortValue: (p) => p.roleLabel, cell: (p) => p.roleLabel },
    {
      id: 'access',
      header: `Access to ${projectName}`,
      sortValue: access,
      cell: (p) => <Chip tone={access(p).startsWith('No') ? 'red' : 'teal'}>{access(p)}</Chip>,
    },
    {
      id: 'files',
      header: 'Files added',
      align: 'end',
      sortValue: (p) => p.filesAdded,
      sortWords: ['fewest first', 'most first'],
      cell: (p) => p.filesAdded,
    },
  ];
  return (
    <Panel
      title="Members"
      aside={
        may ? (
          <Link className={kit.link} to="/admin/sharing">
            Manage who can open projects
          </Link>
        ) : null
      }
    >
      <Collection
        id="studio-project-members"
        label={`People who work with ${projectName}`}
        items={people}
        getKey={(p) => p.id}
        getLabel={(p) => p.name}
        columns={columns}
        defaultView="table"
        renderCard={(p) => <CollectionCard icon="user" title={p.name} facts={[p.roleLabel, access(p)]} />}
        renderThumb={(p) => <CollectionThumb icon="user" caption={`${p.name}, ${p.roleLabel}`} />}
      />
      <p className={kit.mutInline}>
        {listed
          ? 'This project has its own list of people. Anyone not on it cannot see it.'
          : 'This project has no list of its own, so what each person can do follows their role.'}
      </p>
    </Panel>
  );
}
