import { useState, type ReactNode } from 'react';
import { engines, type EngineKey, type EngineSettings } from '../../../../shared/contract/engines.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { sayError, useLoad } from './useLoad.ts';
import { estimate, STATUS_WORDS, WHERE } from './words.ts';
import styles from './engines.module.css';

/**
 * "Compare engines" for one project or batch. Every batch is read by the base engine (Standard). Nothing else runs unless an owner
 * switches this on. With no engine connected the switch explains why and cannot start; only a labelled sample workspace shows sample output.
 */
export function EnginesPanel({
  collectionId,
  pages,
  compareHref,
}: {
  collectionId: string;
  pages: number;
  compareHref: string;
}): ReactNode {
  const list = useLoad(() => call(engines.list), `engines-${collectionId}`);
  const saved = useLoad(() => call(engines.settings, {}, { id: collectionId }), `engine-settings-${collectionId}`);
  const [problem, setProblem] = useState('');
  const [trial, setTrial] = useState('');
  const [busy, setBusy] = useState(false);
  if (list.status === 'error')
    return (
      <p className={styles.problem} role="alert">
        {list.error.status === 403 || list.error.status === 404 ? 'Comparing engines is not part of your role here.' : list.error.message}
      </p>
    );
  if (list.status !== 'ready' || saved.status !== 'ready') return <div className={styles.skeleton} role="status" aria-label="Loading" />;
  const { engines: all, sample, connected, may } = list.data;
  const s = saved.data;
  const base = all.find((e) => e.key === 'standard');
  const others = all.filter((e) => e.key !== 'standard');
  const blocked = !connected && !sample;
  const save = async (next: EngineSettings): Promise<void> => {
    setProblem('');
    try {
      await call(engines.saveSettings, next, { id: collectionId });
      saved.reload();
    } catch (e) {
      setProblem(sayError(e));
    }
  };
  const pick = (k: EngineKey): void => {
    const extra = s.extra.includes(k) ? s.extra.filter((x) => x !== k) : [...s.extra, k].slice(0, 3);
    void save({ ...s, extra, winner: s.winner && (s.winner === 'standard' || extra.includes(s.winner)) ? s.winner : null });
  };
  const est = estimate(all, s.extra, pages);
  const runTrial = async (): Promise<void> => {
    setBusy(true);
    setTrial('');
    try {
      setTrial((await call(engines.trial, {}, { id: collectionId })).message);
    } catch (e) {
      setTrial(sayError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={styles.panel} aria-labelledby={`eng-${collectionId}`}>
      <h3 id={`eng-${collectionId}`} className={styles.title}>
        Reading engines
      </h3>
      {base ? (
        <div className={styles.base}>
          <b>{base.name}</b> reads every batch. <span className={styles.mut}>{base.good}</span>
          <div className={styles.facts}>
            <Chip>{WHERE[base.runs]}</Chip>
            <Chip>
              {base.credits} {base.credits === 1 ? 'credit' : 'credits'} a page
            </Chip>
            <Chip tone={base.status === 'connected' ? 'ok' : 'amber'}>{STATUS_WORDS[base.status]}</Chip>
          </div>
        </div>
      ) : null}

      <label className={styles.switch} data-off={!may.configure || (blocked && !s.compare) || undefined}>
        <input
          type="checkbox"
          role="switch"
          checked={s.compare}
          disabled={!may.configure || (blocked && !s.compare)}
          onChange={(e) => void save({ ...s, compare: e.target.checked, extra: e.target.checked ? s.extra : [], winner: null })}
        />
        <span className={styles.knob} aria-hidden="true" />
        <span>
          <b>Compare engines</b>
          <span className={styles.mut}>
            {' '}
            Read the same pages with more than one engine and compare. Nothing extra runs unless this is on.
          </span>
        </span>
      </label>
      {!may.configure ? <p className={styles.mut}>Only an Admin switches this on or off.</p> : null}
      {blocked ? (
        <p className={styles.note} role="note">
          <b>No reading engine is connected.</b> Every page is waiting for one, so there is nothing to compare and this switch cannot start
          yet.
        </p>
      ) : null}
      {sample ? (
        <p className={styles.note} role="note">
          <Chip tone="amber">SAMPLE</Chip> This is a sample workspace. The comparison shows made-up readings so you can judge the screen.
          They are not real readings.
        </p>
      ) : null}

      {s.compare ? (
        <>
          <fieldset className={styles.picker} disabled={!may.configure}>
            <legend>Extra engines (up to 3)</legend>
            {others.map((e) => (
              <label key={e.key} className={styles.engine}>
                <input type="checkbox" checked={s.extra.includes(e.key)} onChange={() => pick(e.key)} />
                <span>
                  <b>{e.name}</b> <span className={styles.mut}>{e.good}</span>
                  <span className={styles.facts}>
                    <Chip>{WHERE[e.runs]}</Chip>
                    <Chip>
                      {e.credits} {e.credits === 1 ? 'credit' : 'credits'} a page
                    </Chip>
                    <Chip tone={e.status === 'connected' ? 'ok' : 'amber'}>{STATUS_WORDS[e.status]}</Chip>
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          <dl className={styles.estimate} aria-label="What the extra engines add">
            <div>
              <dt>Extra credits</dt>
              <dd>
                {est.credits} for {pages} {pages === 1 ? 'page' : 'pages'}
              </dd>
            </div>
            <div>
              <dt>Extra time</dt>
              <dd>
                {est.time}
                {est.sample ? ' (sample figure)' : ''}
              </dd>
            </div>
            {s.extra.map((k) => {
              const e = all.find((x) => x.key === k);
              return e ? (
                <div key={k}>
                  <dt>{e.name} runs</dt>
                  <dd>{WHERE[e.runs].toLowerCase()}</dd>
                </div>
              ) : null;
            })}
          </dl>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={s.skipAgreed}
              disabled={!may.configure}
              onChange={(e) => void save({ ...s, skipAgreed: e.target.checked })}
            />
            <span>Fields where every engine agrees can skip the human check</span>
          </label>
          <div className={styles.actions}>
            <Button
              size="sm"
              state={busy ? 'loading' : 'idle'}
              disabled={!may.configure || s.extra.length === 0}
              onClick={() => void runTrial()}
            >
              Try on 20 pages first
            </Button>
            <Link className={styles.link} to={compareHref}>
              See the comparison
            </Link>
          </div>
          {trial ? (
            <p className={styles.note} role="status">
              {trial}
            </p>
          ) : null}
        </>
      ) : null}
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
      {may.technical ? (
        <details className={styles.details}>
          <summary>Technical details</summary>
          {connected ? (
            <ul>
              {all.map((e) => (
                <li key={e.key}>
                  {e.name}: {e.technical ? `${e.technical.name}, version ${e.technical.version}` : 'no technical name reported'}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.mut}>No engine is installed, so there is no technical name or version to show yet.</p>
          )}
          <p className={styles.mut}>Credits a page are proposed defaults until the owner confirms them.</p>
        </details>
      ) : null}
    </section>
  );
}
