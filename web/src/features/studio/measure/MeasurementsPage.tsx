import { useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { features, type FeatureCard } from '../../../../../shared/contract/features.ts';
import { library } from '../../../../../shared/contract/library.ts';
import { ApiError, call } from '../../../api.ts';
import { Meter } from '../../../motion/Meter.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Slider } from '../../../ui/Slider.tsx';
import { Legend, TAG_TONE } from '../catalogue/Legend.tsx';
import { useCrumb, useDarkShell, useStudio } from '../context.tsx';
import { useSiblings } from '../editor/useSiblings.ts';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { Status } from '../kit/Status.tsx';
import { Switch } from '../kit/Switch.tsx';
import type { StudioParams } from '../routes.ts';
import { CRACKLE, DAMAGE, MEASURE_TOOLS } from './data.ts';
import kit from '../kit/kit.module.css';
import styles from './measure.module.css';

type File = Out<typeof library.file>['file'];
const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/** S5-31: tape and film repair. Each tool says what it measures, what it changed and what it left alone. The measurements are samples until a repair engine is connected. */
export function MeasurementsPage({ params }: { params: StudioParams }): ReactNode {
  useDarkShell();
  const id = params.id ?? '';
  const { level, ready } = useStudio();
  const q = useResource(() => call(library.file, {}, { id }), `measure-${id}`);
  if (ready && level(21) === 'Hidden') return <Closed who="people who may repair tapes and films" />;
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(d) => <Measurements file={d.file} />}
      </Status>
    </div>
  );
}

function Measurements({ file }: { file: File }): ReactNode {
  const me = useMe();
  useCrumb(file.name);
  const sibs = useSiblings(file.collectionId, file.id);
  const cat = useResource(() => call(features.list, {}), 'measure-catalogue');
  const [said, setSaid] = useState('');
  const cards = MEASURE_TOOLS.flatMap((n) => {
    const c = cat.data?.features.find((f) => f.no === n);
    return c && c.level !== 'Hidden' ? [c] : [];
  });
  const run = async (n: number): Promise<void> => {
    setSaid('');
    try {
      const r = await call(features.runJob, { fileIds: [file.id], options: {} }, { n });
      setSaid(
        r.approval
          ? 'Waiting for an approval before it can start.'
          : r.job?.status === 'not_connected'
            ? 'Saved as a request. No repair engine is connected, so nothing was changed and the original is untouched.'
            : 'Started.',
      );
    } catch (e) {
      setSaid(say(e));
    }
  };
  return (
    <>
      <header className={styles.head}>
        <div>
          <h1 tabIndex={-1}>Tape and film repair: measurements</h1>
          <p>What was measured, what was changed, and what was left alone. Long gaps and AI frames are always marked.</p>
        </div>
        {me.sample ? <Chip tone="amber">All numbers are samples</Chip> : null}
      </header>
      <div className={styles.fileLine}>
        <b>{file.name}</b>
        <span>{sibs ? `${sibs.name}, file ${sibs.at} of ${sibs.of}` : 'Not in a project'}</span>
      </div>
      {said ? (
        <p className={styles.said} role="status">
          {said}
        </p>
      ) : null}
      <Status q={cat} rows={6}>
        {() => (
          <div className={styles.grid2}>
            {cards.map((c) => (
              <Tool key={c.no} card={c} sample={me.sample} onRun={() => void run(c.no)} />
            ))}
          </div>
        )}
      </Status>
      <Legend />
      <p className={styles.mut}>
        {me.sample
          ? 'Pictures are public-domain samples; the measurements are made up to show the idea.'
          : 'The original is never changed. Numbers appear here when a repair engine has run.'}
      </p>
    </>
  );
}

function Tool({ card, sample, onRun }: { card: FeatureCard; sample: boolean; onRun: () => void }): ReactNode {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [on, setOn] = useState(true);
  return (
    <section className={styles.tool} aria-label={card.name}>
      <div className={styles.toolHead}>
        <span className={styles.no}>{card.no}</span>
        <h2>{card.name}</h2>
        {card.ai ? <Chip icon="sparkle">AI</Chip> : null}
        <Chip tone={TAG_TONE[card.tag]}>{card.tag}</Chip>
      </div>
      <p>{card.subtitle}</p>
      {sample ? (
        <Sample no={card.no} a={a} b={b} on={on} setA={setA} setB={setB} setOn={setOn} />
      ) : (
        <NotConnected
          what="Measurements"
          why="They come from a repair engine, and none is connected, so nothing has been measured on this file."
        />
      )}
      <div>
        <Button size="sm" variant="ghost" disabled={card.tag === 'Later'} onClick={onRun}>
          {card.tag === 'Later' ? 'Not built' : 'Run on this file'}
        </Button>
      </div>
      <p className={styles.build}>{`${card.module} · ${card.tag}`}</p>
    </section>
  );
}

function Sample({
  no,
  a,
  b,
  on,
  setA,
  setB,
  setOn,
}: {
  no: number;
  a: number;
  b: number;
  on: boolean;
  setA: (n: number) => void;
  setB: (n: number) => void;
  setOn: (v: boolean) => void;
}): ReactNode {
  if (no === 21)
    return (
      <>
        <div className={styles.metric}>
          <div>
            <b>-8.1%</b>
            <span>speed estimate</span>
          </div>
          <div>
            <b>0.88</b>
            <span>confidence</span>
          </div>
          <div>
            <b>0.42% to 0.11%</b>
            <span>wobble (wow and flutter)</span>
          </div>
        </div>
        <Slider label="Speed fix" min={-15} max={15} step={0.1} value={a || -8.1} format={(n) => `${n.toFixed(1)}%`} onChange={setA} />
        <Slider label="Wobble smoothing" min={0} max={100} value={b || 60} format={(n) => `${n}%`} onChange={setB} />
        <p className={styles.mut}>
          Method: the speaker&rsquo;s pitch compared with the normal range for that kind of voice. No reference tone is needed.
        </p>
      </>
    );
  if (no === 24)
    return (
      <>
        <div className={styles.scroll} role="region" aria-label="Damage by scene, scrollable" tabIndex={0}>
          <table className={styles.dt}>
            <caption className={styles.cap}>Damage by scene (sample)</caption>
            <thead>
              <tr>
                <th scope="col">Scene</th>
                <th scope="col">Scratches</th>
                <th scope="col">Dust</th>
                <th scope="col">Flicker</th>
                <th scope="col">Damage</th>
                <th scope="col">Fix</th>
              </tr>
            </thead>
            <tbody>
              {DAMAGE.map((r) => (
                <tr key={r.scene}>
                  <td>{r.scene}</td>
                  <td className={styles.num}>{r.scratches}</td>
                  <td className={styles.num}>{r.dust}</td>
                  <td className={styles.num}>{r.flicker}</td>
                  <td>
                    <Meter
                      value={r.damage}
                      label={`Damage in ${r.scene}, sample`}
                      tone={r.damage > 60 ? 'red' : r.damage > 25 ? 'amber' : 'ok'}
                    />
                  </td>
                  <td>{r.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.mut}>Damage is the share of frames in the scene with at least one mark.</p>
      </>
    );
  if (no === 22)
    return (
      <>
        <div className={styles.metric}>
          <div>
            <b>412</b>
            <span>clicks</span>
          </div>
          <div>
            <b>3</b>
            <span>gaps</span>
          </div>
          <div>
            <b>1</b>
            <span>gap too long to fill</span>
          </div>
        </div>
        <div className={styles.scroll} role="region" aria-label="Clicks and gaps found, scrollable" tabIndex={0}>
          <table className={styles.dt}>
            <caption className={styles.cap}>Clicks and gaps found (sample)</caption>
            <thead>
              <tr>
                <th scope="col">At</th>
                <th scope="col">Kind</th>
                <th scope="col">Length</th>
                <th scope="col">Action</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {CRACKLE.map((r) => (
                <tr key={r.at}>
                  <td className={styles.num}>{r.at}</td>
                  <td>{r.kind}</td>
                  <td className={styles.num}>{r.length}</td>
                  <td>{r.action}</td>
                  <td>
                    <Chip tone={r.result === 'Kept' ? 'ok' : 'amber'}>{r.result}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Slider label="Click removal strength" min={0} max={100} value={a || 70} format={(n) => `${n}%`} onChange={setA} />
        <Switch label="Never fill a gap longer than 1 second" on={on} onChange={setOn} />
        <p className={styles.mut}>Original file: kept, never changed.</p>
      </>
    );
  return (
    <>
      <div className={styles.metric}>
        <div>
          <b>0.64</b>
          <span>sharpen</span>
        </div>
        <div>
          <b>0.70</b>
          <span>grain kept</span>
        </div>
        <div>
          <b>16 to 32</b>
          <span>frames per second</span>
        </div>
      </div>
      <dl className={styles.kv}>
        <dt>Frames made by AI</dt>
        <dd>1,980 of 3,960</dd>
        <dt>Tagged on the film</dt>
        <dd>Yes, every AI frame</dd>
        <dt>Graphics card time</dt>
        <dd>38 s per minute of film (sample)</dd>
      </dl>
      <Switch label="Smoother motion" on={on} onChange={setOn} />
    </>
  );
}
