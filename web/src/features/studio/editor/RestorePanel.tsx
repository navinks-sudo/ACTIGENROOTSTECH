import { useState, type ReactNode } from 'react';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { cx } from '../../../ui/cx.ts';
import { Icon } from '../../../ui/Icon.tsx';
import { Slider } from '../../../ui/Slider.tsx';
import styles from './editor.module.css';
import type { EditorTool } from './tools.ts';

export type Manual = Readonly<Record<string, number>>;

/** The settings of one tool: every step starts on Auto; moving a slider makes that step Manual. In a real workspace nothing is auto-tuned (no engine), so an Auto step shows the word, not a number. */
export function RestorePanel({
  tool,
  manual,
  onManual,
  sample,
  canRun,
  busy,
  onRerun,
  onBatch,
  children,
}: {
  tool: EditorTool;
  manual: Manual;
  onManual: (m: Manual) => void;
  sample: boolean;
  canRun: boolean;
  busy: 'idle' | 'loading' | 'success';
  onRerun: () => void;
  onBatch: () => void;
  children?: ReactNode;
}): ReactNode {
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const live = tool.steps.filter((s) => !s.later);
  const isManual = (k: string): boolean => manual[k] !== undefined;
  const reset = (): void => {
    onManual({});
    setMode('auto');
  };
  return (
    <aside className={styles.side} aria-label={tool.heading}>
      <div className={styles.sideHead}>
        <h2>{tool.heading}</h2>
        <div className={styles.seg} role="group" aria-label="How the settings are chosen">
          {(['auto', 'manual'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              className={cx(styles.segBtn, mode === m && styles.segOn)}
              onClick={() => (m === 'auto' ? reset() : setMode('manual'))}
            >
              {m === 'auto' ? 'Auto' : 'Manual'}
            </button>
          ))}
        </div>
      </div>
      <p className={styles.hint}>
        {sample
          ? 'Amber mark = the value auto-tune chose (sample). Moving a slider switches that step to Manual.'
          : 'No reading engine is connected, so nothing is chosen automatically. Moving a slider sets that step by hand.'}
      </p>
      <div className={styles.steps}>
        {tool.steps.map((s) =>
          s.later ? (
            <div key={s.key} className={styles.later}>
              <b>{s.label}</b>
              <Chip tone="neutral">Later</Chip>
              <span>{s.later}</span>
            </div>
          ) : (
            <Slider
              key={s.key}
              label={s.label}
              min={s.min}
              max={s.max}
              step={s.step}
              value={manual[s.key] ?? (sample ? s.auto : s.rest)}
              format={(n) => (isManual(s.key) || sample ? s.show(n) : 'auto')}
              {...(sample ? { mark: s.auto } : {})}
              badge={<Chip tone={isManual(s.key) ? 'amber' : 'ok'}>{isManual(s.key) ? 'Manual' : 'Auto'}</Chip>}
              onChange={(n) => {
                setMode('manual');
                onManual({ ...manual, [s.key]: n });
              }}
            />
          ),
        )}
      </div>
      {children}
      <div className={styles.sideActions}>
        <Button variant="ghost" size="sm" onClick={reset} disabled={Object.keys(manual).length === 0 && mode === 'auto'}>
          Reset to auto
        </Button>
        <Button variant="ghost" size="sm" icon="layers" state={busy} disabled={!canRun || live.length === 0} onClick={onBatch}>
          Apply to batch
        </Button>
      </div>
      <button type="button" className={styles.rerun} onClick={onRerun} disabled={!canRun}>
        <Icon name="refresh" size={15} motion="spin" /> Re-run with these settings
      </button>
    </aside>
  );
}
