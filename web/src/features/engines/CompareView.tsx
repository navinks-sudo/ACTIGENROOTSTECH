import { useState, type ReactNode } from 'react';
import { engines, type CompareOut, type EngineKey } from '../../../../shared/contract/engines.ts';
import { call } from '../../api.ts';
import { CountUp } from '../../motion/CountUp.tsx';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { sayError, useLoad } from './useLoad.ts';
import styles from './engines.module.css';

type Field = CompareOut['pages'][number]['fields'][number];

/**
 * The comparison, page by page and field by field. Differences are marked, fields every engine agrees on say Agreed, and a person
 * chooses. Answers are never merged: each accepted field is one engine's reading or the person's own edit, and is recorded.
 */
export function CompareView({ collectionId, backHref }: { collectionId: string; backHref: string }): ReactNode {
  const cmp = useLoad(() => call(engines.compare, {}, { id: collectionId }), `compare-${collectionId}`);
  const list = useLoad(() => call(engines.list), `compare-engines-${collectionId}`);
  const saved = useLoad(() => call(engines.settings, {}, { id: collectionId }), `compare-settings-${collectionId}`);
  const [out, setOut] = useState<CompareOut | null>(null);
  const [problem, setProblem] = useState('');
  const [edit, setEdit] = useState<Record<string, string>>({});
  if (cmp.status === 'error' || list.status === 'error')
    return (
      <p className={styles.problem} role="alert">
        {(cmp.error ?? list.error)?.status === 403 || (cmp.error ?? list.error)?.status === 404
          ? 'Comparing engines is not part of your role here.'
          : 'The comparison could not load. Try again.'}
      </p>
    );
  if (cmp.status !== 'ready' || list.status !== 'ready' || saved.status !== 'ready')
    return <div className={styles.skeleton} role="status" aria-label="Loading" />;
  const d = out ?? cmp.data;
  const names = new Map<string, string>(list.data.engines.map((e) => [e.key, e.name]));
  const name = (k: string): string => (k === 'edited' ? 'Your edit' : (names.get(k) ?? k));
  const choose = async (page: string, f: Field, engine: EngineKey | 'edited', value: string): Promise<void> => {
    setProblem('');
    try {
      setOut(await call(engines.choose, { page, field: f.field, engine, value }, { id: collectionId }));
    } catch (e) {
      setProblem(sayError(e));
    }
  };
  const decide = async (winner: EngineKey): Promise<void> => {
    setProblem('');
    try {
      await call(engines.saveSettings, { ...saved.data, winner }, { id: collectionId });
      saved.reload();
    } catch (e) {
      setProblem(sayError(e));
    }
  };
  if (!d.ready)
    return (
      <div className={styles.panel}>
        <p className={styles.note} role="note">
          <b>Nothing to compare.</b> {d.reason}
        </p>
        <Link className={styles.link} to={backHref}>
          Back to the project settings
        </Link>
      </div>
    );
  const winner = saved.data.winner;
  return (
    <div className={styles.compare}>
      <div className={styles.summary} aria-label="How much the engines agree">
        {d.sample ? <Chip tone="amber">SAMPLE: made-up readings, not real ones</Chip> : null}
        <div>
          <CountUp value={d.summary.agreed} /> <span className={styles.mut}>of {d.summary.fields} fields agreed</span>
        </div>
        <div>
          <CountUp value={d.summary.disagree} /> <span className={styles.mut}>disagree and need a checker</span>
        </div>
        <div>
          <CountUp value={d.summary.chosen} /> <span className={styles.mut}>chosen so far</span>
        </div>
      </div>
      {problem ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : null}
      {d.pages.map((p) => (
        <section key={p.key} className={styles.page} aria-label={`${p.fileName}, page ${p.page}`}>
          <h3 className={styles.title}>
            {p.fileName}, page {p.page} {d.sample ? <Chip tone="amber">SAMPLE</Chip> : null}
          </h3>
          <div className={styles.scroll}>
            <table className={styles.table}>
              <caption className={styles.cap}>What each engine read on this page</caption>
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  {d.engines.map((k) => (
                    <th key={k} scope="col">
                      {name(k)}
                    </th>
                  ))}
                  <th scope="col">Decision</th>
                </tr>
              </thead>
              <tbody>
                {p.fields.map((f) => {
                  const first = f.outputs[d.engines[0] ?? 'standard'];
                  const k = `${p.key}:${f.field}`;
                  return (
                    <tr key={f.field}>
                      <th scope="row">{f.field}</th>
                      {d.engines.map((e) => {
                        const v = f.outputs[e] ?? '';
                        const differs = !f.agreed && v !== first;
                        return (
                          <td key={e} data-diff={differs || undefined}>
                            <span>{v}</span>
                            {!f.agreed ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={f.chosen?.engine === e}
                                onClick={() => void choose(p.key, f, e, v)}
                              >
                                Use this one
                              </Button>
                            ) : null}
                          </td>
                        );
                      })}
                      <td>
                        {f.chosen ? (
                          <span className={styles.chosen}>
                            Chosen: {name(f.chosen.engine)}
                            {f.chosen.version ? `, version ${f.chosen.version}` : ''}, by {f.chosen.by}
                          </span>
                        ) : f.agreed ? (
                          <span className={styles.agreed}>
                            <Chip tone="ok">Agreed</Chip>
                            {f.needsCheck ? (
                              <Button size="sm" variant="ghost" onClick={() => void choose(p.key, f, 'standard', f.outputs.standard ?? '')}>
                                Confirm
                              </Button>
                            ) : (
                              <span className={styles.mut}> No check needed</span>
                            )}
                          </span>
                        ) : (
                          <span className={styles.edit}>
                            <Chip tone="amber">A checker looks</Chip>
                            <input
                              aria-label={`Your own text for ${f.field}`}
                              value={edit[k] ?? ''}
                              placeholder="Or type it yourself"
                              onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={!(edit[k] ?? '').trim()}
                              onClick={() => void choose(p.key, f, 'edited', (edit[k] ?? '').trim())}
                            >
                              Use my text
                            </Button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className={styles.panel} aria-label="The rest of the batch">
        <h3 className={styles.title}>The rest of the batch</h3>
        <p className={styles.mut}>
          Pick the engine for the remaining pages, or keep Standard. {winner ? `Chosen: ${name(winner)}.` : 'Nothing is chosen yet.'}
        </p>
        <div className={styles.actions}>
          {d.engines.map((k) => (
            <Button key={k} size="sm" variant={winner === k ? 'primary' : 'ghost'} onClick={() => void decide(k)}>
              {k === 'standard' ? 'Keep Standard' : `Use ${name(k)}`}
            </Button>
          ))}
        </div>
        <p className={styles.mut}>
          {d.sample ? 'This is a sample workspace, so choosing here starts no run.' : 'The run starts from the project page.'}
        </p>
      </section>
    </div>
  );
}
