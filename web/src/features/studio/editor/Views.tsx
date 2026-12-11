import { useState, type ReactNode } from 'react';
import type { Job } from '../../../../../shared/contract/features.ts';
import type { FileOut } from '../../../../../shared/contract/library.ts';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { cx } from '../../../ui/cx.ts';
import { cssVars } from '../../../ui/cssVars.ts';
import { Icon } from '../../../ui/Icon.tsx';
import { NotConnected } from '../kit/NotConnected.tsx';
import { CompareSlider } from './CompareSlider.tsx';
import styles from './editor.module.css';
import { SAMPLE_PROBLEMS, SAMPLE_QUALITY, SAMPLE_STEPS, SAMPLE_VARIANTS } from './tools.ts';

interface ViewProps {
  file: FileOut;
  picture: string | null;
  sample: boolean;
}
const NO_ENGINE = 'No restoring engine is switched on for this workspace, so no enhanced copy exists yet. The original is kept as it is.';
const when = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** S5-04 (and the stone editor): the picture, with a divider between original and enhanced where an enhanced look exists. */
export function SliderView({ file, picture, sample, settings }: ViewProps & { settings: ReactNode }): ReactNode {
  const [zoom, setZoom] = useState<1 | 2 | 'fit'>('fit');
  const [natural, setNatural] = useState(0);
  const width = zoom === 'fit' || natural === 0 ? '100%' : `${natural * zoom}px`;
  return (
    <>
      <section className={styles.stageCol} aria-label="Picture">
        <div className={cx(styles.stage, 'dark')} role="region" aria-label={`${file.name}, scrollable`} tabIndex={0}>
          {!picture ? (
            <p className={styles.empty}>This kind of file has no picture here.</p>
          ) : sample ? (
            <CompareSlider src={picture} alt={file.name} width={width} />
          ) : (
            <img
              className={styles.solo}
              style={cssVars({ '--w': width })}
              src={picture}
              alt={file.name}
              onLoad={(e) => setNatural(e.currentTarget.naturalWidth)}
            />
          )}
        </div>
        <div className={styles.under}>
          <b>Original is kept</b>
          <span>{sample ? 'Drag the handle or press the arrow keys' : 'Enhanced copy: not connected'}</span>
          <span className={styles.grow} />
          <div className={styles.seg} role="group" aria-label="Zoom">
            {(
              [
                ['Fit', 'fit'],
                ['100%', 1],
                ['200%', 2],
              ] as const
            ).map(([label, z]) => (
              <button
                key={label}
                type="button"
                aria-pressed={zoom === z}
                className={cx(styles.segBtn, zoom === z && styles.segOn)}
                onClick={() => setZoom(z)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {sample ? (
          <p className={styles.note}>
            Sample preview: the enhanced look is made on screen with a plain filter to show the idea. It is not a restoration.
          </p>
        ) : (
          <NotConnected what="Enhanced copy" why={NO_ENGINE} />
        )}
      </section>
      {settings}
    </>
  );
}

/** S5-05: the original beside its enhanced copy, with the before-and-after measurements. */
export function SideBySideView({ picture, sample, file }: ViewProps): ReactNode {
  return (
    <>
      <section className={styles.pair} aria-label="Original and enhanced">
        <figure>
          <figcaption>ORIGINAL</figcaption>
          {picture ? <img src={picture} alt={`${file.name}, original`} /> : <p className={styles.empty}>No picture.</p>}
        </figure>
        <figure>
          <figcaption className={styles.accent}>ENHANCED (AI)</figcaption>
          {picture && sample ? (
            <img className={styles.tuned} src={picture} alt={`${file.name}, enhanced (sample preview)`} />
          ) : (
            <p className={styles.empty}>Enhanced copy: not connected. {NO_ENGINE}</p>
          )}
        </figure>
      </section>
      <aside className={styles.side} aria-label="Quality">
        <div className={styles.sideHead}>
          <h2>Quality, before and after</h2>
          {sample ? <Chip tone="ok">Score 0.61 to 0.93 (sample)</Chip> : null}
        </div>
        {sample ? (
          <>
            <ul className={styles.metrics}>
              {SAMPLE_QUALITY.map((m) => (
                <li key={m.label}>
                  <span>{m.label}</span>
                  <span className={styles.num}>{m.before}</span>
                  <Icon name="chev" size={12} />
                  <b className={styles.num}>{m.after}</b>
                </li>
              ))}
            </ul>
            <h3 className={styles.h3}>Problems found</h3>
            <div className={styles.chips}>
              {SAMPLE_PROBLEMS.map((p) => (
                <Chip key={p} tone="amber">
                  {p}
                </Chip>
              ))}
              <Chip tone="neutral">Curved page: later</Chip>
            </div>
            <h3 className={styles.h3}>Step log (sample)</h3>
            <table className={styles.log}>
              <caption className={styles.cap}>Steps that ran, in order, with time and confidence (sample)</caption>
              <thead>
                <tr>
                  <th scope="col">Step</th>
                  <th scope="col">What</th>
                  <th scope="col">Time</th>
                  <th scope="col">Conf.</th>
                </tr>
              </thead>
              <tbody>
                {SAMPLE_STEPS.map((r) => (
                  <tr key={r.n}>
                    <td className={styles.num}>
                      {r.n} {r.step}
                    </td>
                    <td>{r.what}</td>
                    <td className={styles.num}>{r.time}</td>
                    <td className={styles.num}>{r.conf}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <NotConnected
            what="Quality scores and step log"
            why="Sharpness, contrast, skew, lighting and ink are measured by a restoring engine, and none is connected. Nothing is measured yet, so no number is shown."
          />
        )}
      </aside>
    </>
  );
}

const summary = (j: Job): string => {
  const set = Object.entries(j.options).filter(([k]) => k !== 'mode');
  return set.length ? `By hand: ${set.map(([k, v]) => `${k} ${String(v)}`).join(', ')}` : 'Auto settings';
};

/** S5-06: the versions of the file and the variants side by side. */
export function HistoryView({
  file,
  picture,
  sample,
  jobs,
  onRerun,
  canRun,
}: ViewProps & { jobs: readonly Job[]; onRerun: () => void; canRun: boolean }): ReactNode {
  const [up, setUp] = useState<'2' | '3' | 'over'>('3');
  const shown = sample ? SAMPLE_VARIANTS.slice(0, up === '2' ? 2 : 3) : SAMPLE_VARIANTS.slice(0, 1);
  return (
    <>
      <section className={styles.variants} aria-label="Compare variants">
        <div className={styles.varHead}>
          <h2>Compare variants</h2>
          <div className={styles.seg} role="group" aria-label="How many to show">
            {(
              [
                ['2 up', '2'],
                ['3 up', '3'],
                ['Overlay', 'over'],
              ] as const
            ).map(([label, k]) => (
              <button
                key={k}
                type="button"
                aria-pressed={up === k}
                className={cx(styles.segBtn, up === k && styles.segOn)}
                onClick={() => setUp(k)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {picture && sample && up === 'over' ? (
          <div className={styles.overlay}>
            <CompareSlider src={picture} alt={file.name} width="100%" />
          </div>
        ) : (
          <ul className={styles.tiles}>
            {shown.map((v) => (
              <li key={v.id} className={cx(v.id === 'v4' && styles.current)}>
                {picture ? (
                  <img
                    className={cx(v.look === 'tuned' && styles.tuned, v.look === 'manual' && styles.manual)}
                    src={picture}
                    alt={`${v.name}${v.look === 'plain' ? '' : ' (sample preview)'}`}
                  />
                ) : null}
                <div className={styles.cap2}>
                  <b>{v.name}</b>
                  <Chip tone="neutral">{v.v}</Chip>
                  {sample ? <span className={styles.num}>{v.score}</span> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        {sample ? null : <NotConnected what="Other versions" why={NO_ENGINE} />}
        <div className={styles.accept}>
          <Icon name="check" size={16} />
          <p>
            {sample
              ? "Accepting v4 saves it as the file's enhanced copy and keeps v1 as the original (sample). Nothing can be accepted until a restoring engine is connected."
              : 'There is nothing to accept yet. The original stays as it is.'}
          </p>
          <Button size="sm" disabled title="No enhanced copy exists to accept.">
            Accept
          </Button>
          <Button variant="danger" size="sm" disabled title="No enhanced copy exists to reject.">
            Reject all
          </Button>
        </div>
      </section>
      <aside className={styles.side} aria-label="Versions">
        <div className={styles.sideHead}>
          <h2>Versions</h2>
          <Icon name="history" size={16} />
        </div>
        <ol className={styles.versions}>
          {jobs.map((j, i) => (
            <li key={j.id}>
              <span className={styles.vn}>r{jobs.length - i}</span>
              <span className={styles.vt}>
                <b>Run request</b>
                <small>
                  {summary(j)} · {when(j.created)}
                </small>
              </span>
              <Chip tone="neutral">{j.status === 'not_connected' ? 'Not connected' : j.status}</Chip>
            </li>
          ))}
          {sample
            ? [
                ['v4', 'Auto-tuned, stain 0.72', 'Current'],
                ['v3', 'Manual: contrast +25', 'Rejected'],
                ['v2', 'Auto-tuned, lighter', 'Older'],
              ].map(([v, name, state]) => (
                <li key={v}>
                  <span className={styles.vn}>{v}</span>
                  <span className={styles.vt}>
                    <b>{name}</b>
                    <small>Sample</small>
                  </span>
                  <Chip tone={state === 'Current' ? 'ok' : state === 'Rejected' ? 'red' : 'neutral'}>{state}</Chip>
                </li>
              ))
            : null}
          <li>
            <span className={styles.vn}>v1</span>
            <span className={styles.vt}>
              <b>Original scan</b>
              <small>Uploaded {when(file.created)}</small>
            </span>
            <Chip tone="ok">Kept</Chip>
          </li>
        </ol>
        <button type="button" className={styles.rerun} onClick={onRerun} disabled={!canRun}>
          <Icon name="refresh" size={15} motion="spin" /> Re-run with new settings
        </button>
      </aside>
    </>
  );
}
