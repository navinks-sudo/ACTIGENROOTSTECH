import { useState, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { msg } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { ConfirmDialog } from './Dialogs.tsx';
import { Source } from './LifeTrack.tsx';
import { HistoryList } from './HistoryTab.tsx';
import { KIND_WORD, firstName, lifeItems } from './model.ts';
import type { Part } from './types.ts';
import s from './Person.module.css';

/** The facts about the person, one row each, with where each came from (S4-23). Born and died come from the details; the rest are the events. */
export function FactsTab(p: Part & { onEdit: () => void }): ReactNode {
  const { data, can, reload, onEdit } = p;
  const { person } = data.detail;
  const items = lifeItems(data.detail.events, data.detail.files, data.files);
  const [removing, setRemoving] = useState<string | null>(null);
  const gone = items.find((e) => e.id === removing);
  return (
    <div className={s.cols}>
      <div className={s.col}>
        <section className={s.card} aria-labelledby="facts-title">
          <h2 id="facts-title">Facts and sources</h2>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <caption>Facts, what we have, where each came from</caption>
              <thead>
                <tr>
                  <th scope="col">Fact</th>
                  <th scope="col">What we have</th>
                  <th scope="col">Where from</th>
                  <th scope="col">Kind</th>
                  <th scope="col">
                    <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>Change</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Born', person.born],
                    ['Died', person.died || (person.deceased ? 'Has died (no date)' : '')],
                  ] as const
                ).map(([fact, value]) => (
                  <tr key={fact}>
                    <th scope="row">{fact}</th>
                    <td>{value || 'Not known'}</td>
                    <td>
                      <span className={s.typed}>The details of this person</span>
                    </td>
                    <td>Typed in</td>
                    <td>
                      {can.edit ? (
                        <Button size="sm" variant="quiet" icon="edit" aria-label={`Change ${fact.toLowerCase()}`} onClick={onEdit}>
                          Edit
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {items.map((e) => (
                  <tr key={e.id}>
                    <th scope="row">{e.title}</th>
                    <td>
                      {e.year}
                      {e.place ? `, ${e.place}` : ''}
                    </td>
                    <td>
                      <Source source={e.source} />
                    </td>
                    <td>{e.source?.kind ? KIND_WORD[e.source.kind] : e.source ? 'A file' : 'Typed in'}</td>
                    <td>
                      {can.events ? (
                        <Button
                          size="sm"
                          variant="quiet"
                          icon="trash"
                          aria-label={`Remove ${e.title}, ${e.year}`}
                          onClick={() => setRemoving(e.id)}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {items.length === 0 ? <p className={s.muted}>No events yet. Add one on the Overview tab.</p> : null}
        </section>
        <Spellings {...p} />
      </div>
      <div className={s.col}>
        <PrivacyCard {...p} />
        <section className={s.card} aria-labelledby="hist-title">
          <div className={s.cardHead}>
            <h2 id="hist-title">Change history</h2>
            <Link to={`/app/people/${person.id}/history`} className={s.chipLink}>
              <span>See all</span>
            </Link>
          </div>
          <HistoryList id={person.id} limit={3} />
        </section>
      </div>
      {gone ? (
        <ConfirmDialog
          title="Remove this event?"
          words={`“${gone.title}” (${gone.year}) will be taken off ${firstName(person.name)}'s life track. The file it pointed at stays where it is. This cannot be undone.`}
          yes="Remove the event"
          onClose={() => setRemoving(null)}
          onYes={async () => {
            await call(people.removeEvent, undefined, { id: gone.id });
            reload();
          }}
        />
      ) : null}
    </div>
  );
}

function Spellings({ data, can, reload }: Part): ReactNode {
  const { person, spellings } = data.detail;
  const [word, setWord] = useState('');
  const [failed, setFailed] = useState<string | null>(null);
  const act = async (work: () => Promise<unknown>): Promise<void> => {
    setFailed(null);
    try {
      await work();
      reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };
  return (
    <section className={s.card} aria-labelledby="spell-title">
      <h2 id="spell-title">Name spellings</h2>
      {spellings.length ? (
        <ul className={s.spells} aria-label="Other spellings of the name">
          {spellings.map((x) => (
            <li key={x} className={s.spell}>
              {x}
              {can.spellings ? (
                <button
                  type="button"
                  aria-label={`Remove the spelling ${x}`}
                  onClick={() => void act(() => call(people.removeSpelling, { variant: x }, { id: person.id }))}
                >
                  <Icon name="x" size={14} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.muted}>No other spellings yet.</p>
      )}
      {can.spellings ? (
        <form
          className={s.row}
          aria-label="Add a spelling"
          onSubmit={(e) => {
            e.preventDefault();
            if (word.trim())
              void act(async () => {
                await call(people.addSpelling, { variant: word.trim() }, { id: person.id });
                setWord('');
              });
          }}
        >
          <label className={s.field}>
            Another way to write the name
            <input value={word} maxLength={120} onChange={(e) => setWord(e.target.value)} />
          </label>
          <Button type="submit" size="sm" variant="ghost" icon="plus" disabled={!word.trim()}>
            Add
          </Button>
        </form>
      ) : null}
      {failed ? (
        <p className={s.error} role="alert">
          {failed}
        </p>
      ) : null}
      <p className={s.muted}>Every spelling is searched, so a search for any of them finds this person.</p>
    </section>
  );
}

function PrivacyCard({ data, can, reload }: Part): ReactNode {
  const { person } = data.detail;
  const [failed, setFailed] = useState<string | null>(null);
  const tag = person.minor
    ? 'Under 18'
    : person.living
      ? 'May be alive'
      : person.opened
        ? 'Shown to everyone'
        : person.died || person.deceased
          ? 'Has died'
          : 'Born long ago';
  const toggle = async (opened: boolean): Promise<void> => {
    setFailed(null);
    try {
      await call(people.open, { opened }, { id: person.id });
      reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };
  return (
    <section className={s.card} aria-labelledby="priv-title">
      <div className={s.cardHead}>
        <h2 id="priv-title">Privacy</h2>
        <Chip tone={person.living ? 'amber' : 'neutral'}>{tag}</Chip>
      </div>
      <p className={s.muted}>
        {person.living
          ? 'This person may be alive. The people the Owner has chosen see “Living person” instead of a name and dates, and a shared link never shows them.'
          : person.opened
            ? 'The Owner chose to show this person to everyone, even though they may be alive. A shared link still never shows them.'
            : 'This person is shown to everyone who can see people.'}
      </p>
      {can.open && (person.living || person.opened) ? (
        <label className={s.tick}>
          <input type="checkbox" role="switch" checked={person.opened} onChange={(e) => void toggle(e.target.checked)} />
          Show this person to everyone, even though they may be alive
        </label>
      ) : null}
      {failed ? (
        <p className={s.error} role="alert">
          {failed}
        </p>
      ) : null}
    </section>
  );
}
