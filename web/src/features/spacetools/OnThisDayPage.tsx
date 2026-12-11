import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { DAYS, spaceTools, type OnThisDaySettings } from '../../../../shared/contract/spaceTools.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { msg, useData, useToast, when } from '../../ui.tsx';
import { useLevel } from '../../session.tsx';
import { Loaded, Page } from '../archives/components/Page.tsx';
import { Toggle } from '../archives/components/Toggle.tsx';
import s from './SpaceTools.module.css';

type Settings = z.infer<typeof OnThisDaySettings>;
const dayWord = (d: string): string => d.slice(0, 1).toUpperCase() + d.slice(1);

/** "On this day" e-mail (143): the Owner's settings, and a real preview from this space's dated records for today. */
export function OnThisDayPage(): ReactNode {
  const q = useData(() => call(spaceTools.onThisDay), 'onthisday');
  return (
    <Page title="“On this day” e-mail" sub="A short weekly note of family dates that fall on this day.">
      <Loaded q={q} feature={143}>
        {(d) => <Body d={d} reload={q.reload} />}
      </Loaded>
    </Page>
  );
}

function Body({ d, reload }: { d: z.infer<typeof spaceTools.onThisDay.out>; reload: () => void }): ReactNode {
  const level = useLevel();
  const owner = level(143) === 'Full';
  const toast = useToast();
  const [form, setForm] = useState<Settings>(d.settings);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const save = async (): Promise<void> => {
    setBusy(true);
    setProblem(null);
    try {
      await call(spaceTools.saveOnThisDay, form);
      toast('Saved.');
      reload();
    } catch (e) {
      setProblem(msg(e));
    } finally {
      setBusy(false);
    }
  };
  const send = async (): Promise<void> => {
    try {
      await call(spaceTools.sendOnThisDay, {});
      reload();
    } catch (e) {
      setProblem(msg(e));
    }
  };
  return (
    <div className={s.split}>
      <Card as="section" className={s.card}>
        <h2 className={s.h2}>Today’s e-mail, {d.preview.date}</h2>
        <p className={s.subject}>{d.preview.subject}</p>
        {d.preview.items.length ? (
          <ul className={s.items}>
            {d.preview.items.map((i) => (
              <li key={`${i.kind}-${i.to}`}>
                <span className={s.year}>{i.year ?? ''}</span>
                <Link to={i.to}>{i.title}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.hint}>
            Nothing in this space falls on today’s date. Births and deaths need a full date (like 10 Dec 1890); people who might be alive
            are always left out.
          </p>
        )}
        {d.mail.connected ? (
          <p className={s.hint}>{d.mail.reason}</p>
        ) : (
          <NotConnected title="Sending: not connected">{d.mail.reason}</NotConnected>
        )}
        {d.last ? (
          <p className={s.hint}>
            Last try {when(d.last.at)}: {d.last.sent ? 'sent' : 'not sent'}.
          </p>
        ) : null}
        {owner ? (
          <div className={s.actions}>
            <Button variant="ghost" icon="send" onClick={() => void send()}>
              Try sending now
            </Button>
          </div>
        ) : null}
      </Card>
      <Card as="section" className={s.card}>
        <h2 className={s.h2}>Settings</h2>
        <Toggle
          label="Send the e-mail"
          hint="Once a week, on the day you pick."
          checked={form.on}
          disabled={!owner}
          onChange={(on) => setForm({ ...form, on })}
        />
        <label className={s.field}>
          <span>Day of the week</span>
          <select
            value={form.day}
            disabled={!owner}
            onChange={(e) => setForm({ ...form, day: DAYS.find((x) => x === e.target.value) ?? form.day })}
          >
            {DAYS.map((x) => (
              <option key={x} value={x}>
                {dayWord(x)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className={s.box}>
          <legend>Who receives it</legend>
          {d.members.map((m) => (
            <label key={m.id} className={s.check}>
              <input
                type="checkbox"
                disabled={!owner}
                checked={form.recipients.includes(m.id)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    recipients: e.target.checked ? [...form.recipients, m.id] : form.recipients.filter((x) => x !== m.id),
                  })
                }
              />
              <span>{m.name}</span>
            </label>
          ))}
        </fieldset>
        {problem ? (
          <p className={s.problem} role="alert">
            {problem}
          </p>
        ) : null}
        {owner ? (
          <div className={s.actions}>
            <Button icon="check" state={busy ? 'loading' : 'idle'} onClick={() => void save()}>
              Save settings
            </Button>
          </div>
        ) : (
          <p className={s.hint}>Only the Owner changes these settings.</p>
        )}
      </Card>
    </div>
  );
}
