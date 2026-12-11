// S5-30, Module 3's Studio view: choose the profile, the steps, the strength and colour, run the clean-up, and read what happened: the
// workflow stage by stage, measures before and after, problems found, each step with its settings, attempts, engine and warnings. Accept
// and reject go to the server, which checks the role. Every run is a new result; earlier ones stay in the history.
import { Fragment, useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../../shared/contract/library.ts';
import {
  OPS,
  restoration,
  RestoreOptions,
  type Op,
  type Profile,
  type Strength,
  type StudioResult,
} from '../../../../../shared/contract/restoration.ts';
import { ApiError, call } from '../../../api.ts';
import { CountUp } from '../../../motion/CountUp.tsx';
import { PipelineSteps } from '../../../motion/PipelineSteps.tsx';
import { PROFILES, stagesOf } from './stages.ts';
import { cleanPicture, keepCopy } from '../../../quality/clean.ts';
import { Button } from '../../../ui/Button.tsx';
import { Chip, type ChipTone } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import kit from '../kit/kit.module.css';
import styles from './measure.module.css';

const say = (e: unknown): string => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Try again.');
const STRENGTHS: readonly Strength[] = ['light', 'normal', 'strong'];
export const OP_WORDS: Readonly<Record<Op, string>> = {
  orient: 'Turn upright',
  deskew: 'Straighten',
  crop: 'Cut dark edge',
  flatten_light: 'Even out light',
  contrast: 'Contrast',
  denoise: 'Light denoise',
  sharpen: 'Mild sharpen',
  colour_cast: 'Colour cast',
};
const opWords = (op: string): string => OP_WORDS[OPS.find((o) => o === op) ?? 'contrast'] ?? op;
const MEASURES: readonly (readonly [string, string])[] = [
  ['skew_deg', 'Tilt (degrees)'],
  ['laplacian_var', 'Sharpness'],
  ['noise_sigma', 'Grain'],
  ['contrast', 'Contrast'],
  ['background_b', 'Yellowing'],
  ['stain_spread', 'Stains'],
  ['ink_median', 'Ink tone'],
  ['long_side_px', 'Long side (px)'],
];
const isDoc = (p: Profile): boolean => p === 'document' || p === 'certificate';
export const REVIEW_TONE: Readonly<Record<string, ChipTone>> = { pending: 'amber', accepted: 'ok', rejected: 'red' };
const REVIEW_WORDS: Readonly<Record<string, string>> = { pending: 'Waiting for review', accepted: 'Accepted', rejected: 'Rejected' };
const when = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmt = (v: number | undefined): string => (v === undefined ? 'not measured' : String(Math.round(v * 10) / 10));

export interface CleanPanelProps {
  file: FileOut;
  src: string;
  mayRun: boolean;
  latest: StudioResult | null;
  onDone: () => void;
}
/** The settings and the run. "Run" works in this browser with code steps; "Ask the restoring engine" calls the server's restorer. */
export function CleanPanel({ file, src, mayRun, latest, onDone }: CleanPanelProps): ReactNode {
  const [profile, setProfile] = useState<Profile>(file.kind === 'photo' ? 'photo' : 'document');
  const [strength, setStrength] = useState<Strength>('normal');
  const [off, setOff] = useState<readonly Op[]>([]);
  const [colour, setColour] = useState(false);
  const [busy, setBusy] = useState<'idle' | 'browser' | 'engine'>('idle');
  const [said, setSaid] = useState('');
  const [problem, setProblem] = useState('');
  const options = RestoreOptions.parse({ strength, colourise: colour, ops: OPS.filter((o) => !off.includes(o)) });
  const steps = OPS.filter((o) => (isDoc(profile) ? o !== 'colour_cast' : o !== 'orient' && o !== 'flatten_light'));
  const runHere = async (): Promise<void> => {
    setBusy('browser');
    setSaid('');
    setProblem('');
    try {
      const done = await cleanPicture(src, profile, options);
      await keepCopy(file.id, 1, { ...done, profile, options });
      setSaid(
        done.outcome.decision === 'enhanced'
          ? 'A cleaned copy was made and kept beside the original. It waits for review.'
          : done.outcome.report.reason,
      );
      onDone();
    } catch (e) {
      setProblem(say(e));
    }
    setBusy('idle');
  };
  const askEngine = async (): Promise<void> => {
    setBusy('engine');
    setSaid('');
    setProblem('');
    try {
      const r = await call(restoration.run, { fileId: file.id, page: 1, profile, options });
      setSaid(r.kept ? `The restoring engine answered: ${r.result.label}.` : r.result.report.reason || 'Nothing was kept.');
      if (r.kept) onDone();
    } catch (e) {
      setProblem(say(e));
    }
    setBusy('idle');
  };
  return (
    <section className={styles.card} aria-label="Clean up">
      <h2>Clean up</h2>
      <fieldset className={styles.field}>
        <legend>What it is</legend>
        <div className={styles.seg} role="radiogroup" aria-label="What it is">
          {PROFILES.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={profile === k}
              className={profile === k ? styles.segOn : styles.segBtn}
              onClick={() => setProfile(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className={styles.mut}>
          {isDoc(profile)
            ? 'Page rules: code steps only. Words are never redrawn or filled in; tears are only flagged.'
            : 'Photo rules: code steps only here. Repairing tears and scratches needs the AI restoring engine.'}
        </p>
      </fieldset>
      <fieldset className={styles.field}>
        <legend>Steps it may use</legend>
        <div className={styles.opGrid}>
          {steps.map((o) => (
            <label key={o} className={styles.op}>
              <input
                type="checkbox"
                checked={!off.includes(o)}
                onChange={(e) => setOff((x) => (e.target.checked ? x.filter((y) => y !== o) : [...x, o]))}
              />
              {OP_WORDS[o]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className={styles.field}>
        <legend>How strong</legend>
        <div className={styles.seg} role="radiogroup" aria-label="How strong">
          {STRENGTHS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={strength === k}
              className={strength === k ? styles.segOn : styles.segBtn}
              onClick={() => setStrength(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </fieldset>
      <label className={styles.op}>
        <input type="checkbox" checked={colour} disabled={isDoc(profile)} onChange={(e) => setColour(e.target.checked)} />
        Add colour {isDoc(profile) ? '(never for pages)' : '(needs the AI restoring engine: not connected)'}
      </label>
      <div className={styles.picBar}>
        <Button
          size="sm"
          icon="wand"
          iconMotion="tilt"
          state={busy === 'browser' ? 'loading' : 'idle'}
          disabled={!mayRun || busy !== 'idle'}
          title={mayRun ? undefined : 'Your role can accept or reject a result, but not run one.'}
          onClick={() => void runHere()}
        >
          {latest ? 'Re-run with these settings' : 'Run'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon="cpu"
          state={busy === 'engine' ? 'loading' : 'idle'}
          disabled={!mayRun || busy !== 'idle'}
          onClick={() => void askEngine()}
        >
          Ask the restoring engine
        </Button>
      </div>
      <PipelineSteps steps={stagesOf(latest, busy === 'browser')} label="How the clean-up went" />
      <div role="status" aria-live="polite">
        {said ? <p className={styles.mut}>{said}</p> : null}
      </div>
      {problem ? (
        <p className={kit.problemText} role="alert">
          {problem}
        </p>
      ) : null}
    </section>
  );
}

/** Measures before and after, problems found, warnings, and which engine made it. */
export function ResultReport({ r }: { r: StudioResult }): ReactNode {
  const rep = r.report;
  const before = rep.before.score;
  const after = rep.after?.score ?? null;
  const found = rep.before.problems.filter((p) => p.over);
  return (
    <section className={styles.card} aria-label="Quality before and after">
      <div className={styles.cardHead}>
        <h2>Quality before and after</h2>
        <Chip tone={r.decision === 'enhanced' ? 'teal' : 'neutral'} icon={r.decision === 'enhanced' ? 'wand' : 'shield'}>
          {r.decision === 'enhanced' ? r.label : r.decision === 'skipped' ? 'Original: good already' : 'Original kept'}
        </Chip>
        {r.review ? <Chip tone={REVIEW_TONE[r.review] ?? 'neutral'}>{REVIEW_WORDS[r.review]}</Chip> : null}
      </div>
      <div className={styles.score}>
        <b>{before === null ? 'not measured' : <CountUp value={before} />}</b>
        {after !== null && r.decision !== 'skipped' ? (
          <>
            <Icon name="chev" size={18} />
            <b className={after > (before ?? 0) ? styles.good : undefined}>
              <CountUp value={after} />
            </b>
          </>
        ) : null}
        <span>score out of 100</span>
      </div>
      <table className={styles.dt}>
        <caption className={styles.cap}>Measured from the pixels</caption>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col">Before</th>
            <th scope="col">After</th>
          </tr>
        </thead>
        <tbody>
          {MEASURES.filter(([k]) => rep.before.measures[k] !== undefined).map(([k, label]) => (
            <tr key={k}>
              <th scope="row">{label}</th>
              <td className={styles.num}>{fmt(rep.before.measures[k])}</td>
              <td className={styles.num}>{r.decision === 'skipped' ? 'same' : fmt(rep.after?.measures[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {found.length ? (
        <div className={styles.chips} aria-label="Problems found">
          {found.map((p) => (
            <Chip key={p.key} tone="amber" icon="flag">
              {p.words}
            </Chip>
          ))}
        </div>
      ) : (
        <p className={styles.mut}>No problem over its line.</p>
      )}
      {rep.reason ? <p className={styles.mut}>{rep.reason}</p> : null}
      {rep.warnings.length ? (
        <ul className={styles.warn}>
          {rep.warnings.map((w) => (
            <li key={w}>
              <Icon name="alert" size={15} /> {w}
            </li>
          ))}
        </ul>
      ) : null}
      <dl className={styles.kv}>
        <dt>Made by</dt>
        <dd>
          {rep.engine.model}, version {rep.engine.version}
        </dd>
        <dt>Measurements</dt>
        <dd>{rep.attempts} of 8</dd>
        <dt>Time</dt>
        <dd>{rep.steps.reduce((n, s) => n + s.ms, 0)} ms</dd>
        <dt>Run by</dt>
        <dd>
          {r.by}, {when(r.created)}
        </dd>
        {r.reviewedBy ? (
          <>
            <dt>Reviewed by</dt>
            <dd>
              {r.reviewedBy}
              {r.reviewNote ? `: ${r.reviewNote}` : ''}
            </dd>
          </>
        ) : null}
      </dl>
    </section>
  );
}

/** Every setting tried, with its score; the kept one is ticked. */
export function TuneLog({ r }: { r: StudioResult }): ReactNode {
  if (r.report.steps.length === 0) return <p className={styles.mut}>No step was needed or allowed, so nothing was tried.</p>;
  return (
    <ol className={styles.log}>
      {r.report.steps.map((s) => (
        <li key={s.seq} data-kept={s.kept ? '' : undefined}>
          <span className={styles.mut}>{s.attempt === 0 ? 'Once' : `Pass ${s.attempt}`}</span>
          <span>
            {opWords(s.op)}{' '}
            <span className={styles.mut}>
              {Object.entries(s.params)
                .map(([k, v]) => `${k} ${typeof v === 'number' ? Math.round(v * 100) / 100 : String(v)}`)
                .join(', ')}
            </span>
          </span>
          <span className={styles.num}>
            {s.score ?? ''} {s.kept ? <Icon name="check" size={14} /> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Earlier results stay: a re-run adds a new one. */
export function History({
  rows,
  onPick,
  picked,
}: {
  rows: readonly StudioResult[];
  onPick: (id: string) => void;
  picked: string;
}): ReactNode {
  return (
    <ol className={styles.history}>
      {rows.map((r) => (
        <li key={r.id}>
          <button type="button" aria-pressed={picked === r.id} onClick={() => onPick(r.id)}>
            <span>
              {r.decision === 'enhanced' ? r.label : 'Original kept'}
              {r.review ? <Fragment>, {REVIEW_WORDS[r.review]?.toLowerCase()}</Fragment> : null}
            </span>
            <span className={styles.mut}>
              {r.by}, {when(r.created)}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
