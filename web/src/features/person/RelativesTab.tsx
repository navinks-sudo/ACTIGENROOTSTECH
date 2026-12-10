import { useState, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { msg } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { ConfirmDialog } from './Dialogs.tsx';
import { firstName, relativesOf, type Relation } from './model.ts';
import type { Part, PersonData } from './types.ts';
import { clip } from '../family/model.ts';
import s from './Person.module.css';

const GROUPS: readonly Relation[] = ['Parent', 'Partner', 'Child', 'Brother or sister'];
const PLURAL: Record<Relation, string> = {
  Parent: 'Parents',
  Partner: 'Partners',
  Child: 'Children',
  'Brother or sister': 'Brothers and sisters',
};
const initials = (n: string): string =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();

/** Everyone linked to this person, in groups, with a way to link one more person or take a link away. */
export function RelativesTab({ data, can, reload }: Part): ReactNode {
  const { person } = data.detail;
  const all = relativesOf(person.id, data.world.people, data.world.links);
  const [removing, setRemoving] = useState<string | null>(null);
  const gone = all.find((r) => r.linkId === removing);
  return (
    <div className={s.cols}>
      <div className={s.col}>
        {all.length === 0 ? (
          <section className={s.card}>
            <h2>No relatives yet</h2>
            <p className={s.muted}>
              {firstName(person.name)} is not linked to anyone. {can.links ? 'Use the form to link a parent, a partner or a child.' : ''}
            </p>
          </section>
        ) : (
          GROUPS.map((g) => {
            const rows = all.filter((r) => r.relation === g);
            return rows.length ? (
              <section key={g} className={s.card} aria-label={PLURAL[g]}>
                <h2>{PLURAL[g]}</h2>
                <ul className={s.people}>
                  {rows.map((r) => (
                    <li key={`${g}-${r.person.id}`} className={s.person}>
                      <span className={s.initials} aria-hidden="true">
                        {r.person.masked ? '?' : initials(r.person.name)}
                      </span>
                      <span>
                        <Link to={`/app/people/${r.person.id}`}>{r.person.name}</Link>
                        <br />
                        <span className={s.rel}>
                          {r.person.masked ? 'Hidden: may be alive' : r.person.born ? `Born ${r.person.born}` : ''}
                        </span>
                        <ShownBy source={data.detail.linkSources.find((x) => x.linkId === r.linkId)} />
                      </span>
                      {r.suggested ? <Chip tone="amber">Suggested: not confirmed</Chip> : <span />}
                      {can.links && r.linkId ? (
                        <Button
                          size="sm"
                          variant="quiet"
                          icon="trash"
                          aria-label={`Remove the link to ${r.person.name}`}
                          onClick={() => setRemoving(r.linkId)}
                        >
                          Remove link
                        </Button>
                      ) : (
                        <span />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null;
          })
        )}
      </div>
      <div className={s.col}>{can.links ? <LinkForm data={data} can={can} reload={reload} /> : null}</div>
      {gone ? (
        <ConfirmDialog
          title="Remove this link?"
          words={`${firstName(person.name)} and ${gone.person.name} will no longer be shown as linked. Neither person is deleted.`}
          yes="Remove the link"
          onClose={() => setRemoving(null)}
          onYes={async () => {
            await call(people.unlink, undefined, { id: gone.linkId ?? '' });
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

/** The record or the moment of a recording a link was saved from. Nothing when it was linked by hand. */
function ShownBy({ source }: { source: PersonData['detail']['linkSources'][number] | undefined }): ReactNode {
  if (!source) return null;
  const said = clip(source.fromMs, source.toMs);
  return (
    <span className={s.rel}>
      <br />
      Shown by{' '}
      {source.file ? (
        <Link to={`/app/files/${source.file.id}`}>
          {source.file.name}
          {source.page ? `, page ${source.page}` : ''}
        </Link>
      ) : said ? (
        `words said ${said}`
      ) : (
        'a record you cannot open'
      )}
      {source.quote ? `: "${source.quote}"` : ''}
    </span>
  );
}

function LinkForm({ data, reload }: Part): ReactNode {
  const { person } = data.detail;
  const [other, setOther] = useState('');
  const [as, setAs] = useState<'Parent' | 'Partner' | 'Child'>('Parent');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [failed, setFailed] = useState<string | null>(null);
  const choices = data.world.people.filter((p) => p.id !== person.id).sort((a, b) => a.name.localeCompare(b.name));
  const link = async (): Promise<void> => {
    setFailed(null);
    setState('loading');
    try {
      const body =
        as === 'Parent'
          ? { fromId: other, toId: person.id, kind: 'parent' as const }
          : as === 'Child'
            ? { fromId: person.id, toId: other, kind: 'parent' as const }
            : { fromId: person.id, toId: other, kind: 'partner' as const };
      await call(people.link, body);
      setOther('');
      setState('idle');
      reload();
    } catch (e) {
      setFailed(msg(e));
      setState('idle');
    }
  };
  return (
    <section className={s.card} aria-labelledby="link-title">
      <h2 id="link-title">Link someone</h2>
      {choices.length === 0 ? (
        <p className={s.muted}>There is no one else to link yet. Add a person on the People page first.</p>
      ) : (
        <form
          className={s.formGrid}
          onSubmit={(e) => {
            e.preventDefault();
            if (other) void link();
          }}
        >
          <label className={s.field}>
            Who
            <select value={other} onChange={(e) => setOther(e.target.value)} required>
              <option value="">Choose a person</option>
              {choices.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.born ? ` (born ${p.born})` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className={s.field}>
            {`They are ${firstName(person.name)}'s`}
            <select
              value={as}
              onChange={(e) => setAs(e.target.value === 'Partner' ? 'Partner' : e.target.value === 'Child' ? 'Child' : 'Parent')}
            >
              <option value="Parent">Parent</option>
              <option value="Partner">Partner</option>
              <option value="Child">Child</option>
            </select>
          </label>
          <div>
            <Button type="submit" icon="link" state={state} disabled={!other}>
              Link them
            </Button>
          </div>
          {failed ? (
            <p className={s.error} role="alert">
              {failed}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
