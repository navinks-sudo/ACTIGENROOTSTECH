import { useState, type ReactNode } from 'react';
import { archive, type RulesOut } from '../../../../shared/contract/archive.ts';
import { BarChart } from '../../motion/BarChart.tsx';
import { CountUp } from '../../motion/CountUp.tsx';
import { Reveal } from '../../motion/Reveal.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { Loaded, Page } from './components/Page.tsx';
import { Toggle } from './components/Toggle.tsx';
import { call, msg, useData, useMe, useToast } from './data.ts';
import styles from './AccessRulesPage.module.css';

const LEVEL_TEXT: Record<string, string> = {
  Full: 'Can change items',
  'View only': 'Can look',
  Limited: 'Limited',
  Hidden: 'Cannot see',
  'Request approval': 'Must ask',
};

/** The rules that decide what an archive's public catalogue shows, and the effect they have today, counted from the records. */
export function AccessRulesPage(): ReactNode {
  const q = useData(() => call(archive.rules, {}), 'archive-rules');
  return (
    <Page title="Access rules" sub="Who may see what in this archive, and what the public catalogue shows.">
      <Loaded q={q} feature={156}>
        {(rules) => <Rules rules={rules} onSaved={q.set} />}
      </Loaded>
    </Page>
  );
}

function Rules({ rules, onSaved }: { rules: RulesOut; onSaved: (r: RulesOut) => void }): ReactNode {
  const me = useMe();
  const toast = useToast();
  const mayChange = me.platform['privacy.rules'] === 'Full';
  const [years, setYears] = useState(String(rules.closureYears));
  const [pub, setPub] = useState(rules.publicCatalogue);
  const [room, setRoom] = useState(rules.readingRoom);
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const n = Number(years);
  const valid = years.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 150;
  const changed = valid && (n !== rules.closureYears || pub !== rules.publicCatalogue || room !== rules.readingRoom);
  const save = async (): Promise<void> => {
    setState('loading');
    setProblem(null);
    try {
      const out = await call(archive.setRules, { closureYears: n, publicCatalogue: pub, readingRoom: room });
      onSaved(out);
      setState('success');
      toast('Access rules saved.');
      window.setTimeout(() => setState('idle'), 1400);
    } catch (e) {
      setProblem(msg(e));
      setState('idle');
    }
  };
  const i = rules.impact;
  return (
    <div className={styles.grid}>
      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>Rules</h2>
        <label className={styles.years}>
          <span>
            <span className={styles.label}>Hide records under this many years old</span>
            <span className={styles.hint}>Records dated more recently than this stay out of the public catalogue.</span>
          </span>
          <input
            type="number"
            min={0}
            max={150}
            inputMode="numeric"
            value={years}
            disabled={!mayChange}
            aria-invalid={!valid}
            onChange={(e) => setYears(e.target.value)}
          />
        </label>
        <Toggle
          label="Public catalogue"
          hint="Off until an Admin approves it. When it is off, public viewers see nothing."
          checked={pub}
          onChange={setPub}
          disabled={!mayChange}
        />
        <Toggle
          label="Reading-room view"
          hint="The read-only screen for visitors at the reading-room desk."
          checked={room}
          onChange={setRoom}
          disabled={!mayChange}
        />
        {problem ? (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        ) : null}
        {mayChange ? (
          <div className={styles.actions}>
            <Button state={state} disabled={!changed} onClick={() => void save()}>
              Save rules
            </Button>
            <span className={styles.hint}>
              {valid ? 'Every change is written to the audit log.' : 'Years must be a whole number from 0 to 150.'}
            </span>
          </div>
        ) : (
          <p className={styles.hint}>You can look at these rules. An Admin changes them.</p>
        )}
      </Card>

      <Card as="section" className={styles.card}>
        <h2 className={styles.h2}>What the public sees now</h2>
        <p className={styles.big}>
          <CountUp value={i.open} /> <span className={styles.of}>of {i.total.toLocaleString('en')} items are open</span>
        </p>
        <BarChart
          title="Items by what holds them back"
          unit=" items"
          height={120}
          data={[
            { label: 'Open', value: i.open },
            { label: 'Draft', value: i.notAccepted },
            { label: 'No date', value: i.noDate },
            { label: 'Closed', value: i.closed },
            { label: 'Restricted', value: i.restricted },
          ]}
        />
        <dl className={styles.facts}>
          <dt>Draft</dt>
          <dd>The record is not accepted yet.</dd>
          <dt>No date</dt>
          <dd>Accepted, but with no date, so its age is not known.</dd>
          <dt>Closed</dt>
          <dd>Younger than {rules.closureYears} years.</dd>
          <dt>Restricted</dt>
          <dd>In a collection that only some people may open.</dd>
        </dl>
      </Card>

      <Card as="section" className={styles.wide}>
        <h2 className={styles.h2}>Collections with an access list</h2>
        <ul className={styles.cols}>
          {rules.collections.map((c, k) => (
            <Reveal as="li" key={c.id} delay={k * 45} className={styles.col}>
              <div className={styles.colHead}>
                <b>{c.name}</b>
                <span className={styles.hint}>{c.items.toLocaleString('en')} items</span>
              </div>
              {c.people.length === 0 ? (
                <p className={styles.hint}>Open to everyone who can see collections.</p>
              ) : (
                <ul className={styles.people}>
                  {c.people.map((p) => (
                    <li key={p.name}>
                      {p.name}{' '}
                      <span className={styles.hint}>
                        ({p.role}, {LEVEL_TEXT[p.level] ?? p.level})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Reveal>
          ))}
        </ul>
        <p className={styles.hint}>Who is on a list is set under Sharing.</p>
      </Card>
    </div>
  );
}
