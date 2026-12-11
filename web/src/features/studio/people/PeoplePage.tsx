import { useState, type ReactNode } from 'react';
import { people, type PersonOut } from '../../../../../shared/contract/people.ts';
import { ApiError, call } from '../../../api.ts';
import { Link, navigate } from '../../../router.tsx';
import { MenuItem, Popover } from '../../../shell/Popover.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, type Column } from '../../../ui/index.ts';
import { FaceRules, ForgetFace } from '../../photos/FaceRules.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';

const lived = (p: PersonOut): string =>
  p.born || p.died ? `${p.born || '?'} to ${p.died || (p.deceased ? '?' : 'now')}` : 'Dates not added';
const standing = (p: PersonOut): string => (p.deceased ? 'Deceased' : p.minor ? 'Minor' : p.living ? 'Treated as living' : 'Not marked');
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-13: the people of the workspace and who has agreed to have faces grouped. Grouping photos by face needs a reading engine, so that part says Not connected. */
export function PeoplePage(): ReactNode {
  useCrumb('People');
  const { level } = useStudio();
  const q = useResource(() => call(people.list, { limit: 200, offset: 0 }), 'studio-people');
  const [problem, setProblem] = useState('');
  const mayChange = level(136) === 'Full';
  const setFace = async (p: PersonOut): Promise<void> => {
    setProblem('');
    try {
      await call(people.face, { allowed: !p.facePermission }, { id: p.id });
    } catch (e) {
      setProblem(say(e));
    }
    q.reload();
  };
  const toggle = (p: PersonOut): ReactNode =>
    mayChange ? (
      <Button size="sm" variant="ghost" onClick={() => void setFace(p)}>
        {p.facePermission ? 'Stop face grouping' : 'Allow face grouping'}
      </Button>
    ) : null;
  const more = [
    { to: '/app/tree', text: 'Family tree and at a glance', icon: 'tree' as const, show: level(81) !== 'Hidden' },
    { to: '/studio/research', text: 'Research projects', icon: 'book' as const, show: level(88) !== 'Hidden' },
    { to: '/studio/people/merge', text: 'Find duplicate profiles', icon: 'users' as const, show: level(85) !== 'Hidden' },
    { to: '/studio/tools/136', text: 'Face settings', icon: 'cog' as const, show: level(136) !== 'Hidden' },
  ].filter((m) => m.show);
  const columns: Column<PersonOut>[] = [
    { id: 'name', header: 'Person', sortValue: (p) => p.name, cell: (p) => <b>{p.name}</b> },
    { id: 'lived', header: 'Lived', sortValue: (p) => p.born, cell: lived },
    {
      id: 'standing',
      header: 'Shown as',
      sortValue: standing,
      cell: (p) => <Chip tone={p.living ? 'amber' : 'neutral'}>{standing(p)}</Chip>,
    },
    {
      id: 'face',
      header: 'Face grouping',
      sortValue: (p) => String(p.facePermission),
      cell: (p) => <Chip tone={p.facePermission ? 'ok' : 'neutral'}>{p.facePermission ? 'Allowed' : 'Not allowed'}</Chip>,
    },
    {
      id: 'research',
      header: 'Research',
      cell: (p) =>
        p.masked || level(88) === 'Hidden' ? null : (
          <Link className={kit.link} to={`/studio/people/${p.id}/evidence`}>
            Evidence
            <span className={kit.cap}>: {p.name}</span>
          </Link>
        ),
    },
    {
      id: 'do',
      header: 'Actions',
      cell: (p) => (
        <span className={kit.rowActions}>
          {toggle(p)}
          <ForgetFace person={p} onDone={q.reload} />
        </span>
      ),
    },
  ];
  return (
    <div className={kit.page}>
      <Status q={q} rows={5}>
        {(d) => {
          const allowed = d.people.filter((p) => p.facePermission).length;
          return (
            <>
              <PageHeader
                title="People and faces"
                sub={`${d.total} ${d.total === 1 ? 'person' : 'people'} in this workspace. Face grouping is allowed for ${allowed}.`}
                actions={
                  <>
                    {level(83) !== 'Hidden' ? (
                      <Button icon="plus" onClick={() => navigate('/studio/people/add')}>
                        Add people from records
                      </Button>
                    ) : null}
                    {more.length > 0 ? (
                      <Popover label="More" icon="dots" text="More">
                        {(close) =>
                          more.map((m) => (
                            <MenuItem
                              key={m.to}
                              icon={m.icon}
                              onSelect={() => {
                                close();
                                navigate(m.to);
                              }}
                            >
                              {m.text}
                            </MenuItem>
                          ))
                        }
                      </Popover>
                    ) : null}
                  </>
                }
              />
              <div className={layout.banner} role="note">
                <p>
                  <b>Names are added only by a person.</b> Groups are suggestions. People who might be alive are hidden from viewers and
                  from exports.
                </p>
              </div>
              <FaceRules />
              <Panel title="People" aside={<span className={kit.mutInline}>Photo groups need the reading engine (see below)</span>}>
                <Collection
                  id="studio-people"
                  label="People in this workspace"
                  items={d.people}
                  getKey={(p) => p.id}
                  getLabel={(p) => p.name}
                  columns={columns}
                  defaultView="table"
                  empty={<p>No people yet. People are added from the family tree or a page of text.</p>}
                  renderCard={(p) => (
                    <CollectionCard
                      icon="user"
                      badge={
                        <Chip tone={p.facePermission ? 'ok' : 'neutral'}>{p.facePermission ? 'Faces allowed' : 'No face grouping'}</Chip>
                      }
                      title={p.name}
                      facts={[lived(p), standing(p)]}
                      actions={toggle(p)}
                    />
                  )}
                  renderThumb={(p) => (
                    <CollectionThumb
                      icon="user"
                      badge={<Chip tone={p.facePermission ? 'ok' : 'neutral'}>{p.facePermission ? 'Allowed' : 'Not allowed'}</Chip>}
                      caption={p.name}
                    />
                  )}
                />
                {problem ? (
                  <p className={kit.problemText} role="alert">
                    {problem}
                  </p>
                ) : null}
              </Panel>
              <NotConnected
                what="Grouping photos by face"
                why="No reading engine is switched on for this workspace yet, so no faces are found and no groups are made. The people above and the permission for each work today."
              />
              <Panel title="What a project without consent sees">
                <p className={kit.mutInline}>
                  If face grouping has not been allowed for a person, nothing is found or stored about their face, and the Faces step is
                  skipped for them. Only an Admin can allow it.
                </p>
              </Panel>
            </>
          );
        }}
      </Status>
    </div>
  );
}
