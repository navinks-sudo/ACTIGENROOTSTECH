import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { Link } from '../../router.tsx';
import { Button } from '../../ui/Button.tsx';
import { cx } from '../../ui/cx.ts';
import { Icon } from '../../ui/Icon.tsx';
import { VisuallyHidden } from '../../ui/VisuallyHidden.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { sizeText, uploadRows } from './logic.ts';
import { UploadSteps } from './UploadSteps.tsx';
import { useSpecks } from './useSpecks.ts';
import { useUploadFlow, type Failure } from './useUploadFlow.ts';
import enter from '../../motion/enter.module.css';
import styles from './AddAnything.module.css';

export interface Added {
  saved: readonly FileOut[];
  failures: readonly Failure[];
  /** Where the last picture was on screen, so it can fly into the list. Only set when the last file added was a photo. */
  from: DOMRect | null;
}
const ICON = { image: 'image', audio: 'mic', video: 'video', paper: 'file' } as const;

/** The Add anything card: drop files on it or choose them. While they are being added the card turns into the steps for each file, in place, and the picture then flies into Recently added. */
export function AddAnything({ onAdded }: { onAdded: (a: Added) => void }): ReactNode {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shot = useRef<HTMLDivElement>(null);
  const [hot, setHot] = useState(false);
  const { flow, start, dismiss } = useUploadFlow((saved, failures) => {
    const last = saved.at(-1);
    onAdded({ saved, failures, from: last?.kind === 'photo' ? (shot.current?.getBoundingClientRect() ?? null) : null });
  });
  const running = flow.phase !== 'idle';
  useSpecks(canvas, hot && !running);
  const flies = flow.phase === 'done' && flow.saved.at(-1)?.kind === 'photo' && flow.preview !== null;

  const drop = (e: DragEvent): void => {
    e.preventDefault();
    setHot(false);
    start([...e.dataTransfer.files]);
  };
  const failed = flow.failures.length > 0;
  const status =
    flow.phase === 'idle'
      ? ''
      : flow.phase === 'done'
        ? failed
          ? `${flow.failures.length} could not be added`
          : `${flow.saved.length} added`
        : flow.savedNow
          ? `${flow.name} saved`
          : `Adding ${flow.name}`;
  return (
    <section
      className={cx(enter.in, styles.add, running && styles.running)}
      style={cssVars({ '--i': 1 })}
      data-hot={hot && !running}
      aria-labelledby="add-title"
      onPointerEnter={() => setHot(true)}
      onPointerLeave={() => setHot(false)}
      onDragEnter={(e) => {
        e.preventDefault();
        setHot(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setHot(true);
      }}
      onDragLeave={() => setHot(false)}
      onDrop={drop}
    >
      <canvas ref={canvas} className={styles.specks} aria-hidden="true" />
      <svg className={styles.rim} aria-hidden="true">
        <rect rx="18" ry="18" pathLength={1} />
      </svg>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label="Choose files"
        onChange={(e) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          start(files);
        }}
      />
      {!running ? (
        <>
          <div className={styles.big} aria-hidden="true">
            <Icon name="upload" size={30} strokeWidth={1.5} />
          </div>
          <div className={styles.words}>
            <h2 id="add-title" className={styles.title}>
              Add anything
            </h2>
            <p className={styles.long}>Drop a photo, letter, tape or film here. We read it and tell you when it is ready.</p>
            <p className={styles.short}>Photo, letter, tape or film</p>
          </div>
          <Button size="lg" onClick={() => input.current?.click()}>
            Choose files
          </Button>
        </>
      ) : (
        <>
          <div ref={shot} className={cx(styles.shot, flies && styles.gone)} data-scan={flow.phase === 'running' && !flow.savedNow}>
            {flow.preview ? <img src={flow.preview} alt="" /> : <Icon name={ICON[flow.kind]} size={34} strokeWidth={1.5} />}
          </div>
          <div className={styles.runWords}>
            <h2 id="add-title" className={styles.sr}>
              Adding your files
            </h2>
            <UploadSteps rows={uploadRows(flow.savedNow, flow.pct)} name={flow.name} />
            <p className={styles.note}>AI reading is not connected yet. Your file is saved and the original is never changed.</p>
            {flow.failures.map((f) => (
              <p key={f.name} className={styles.problem} role="alert">
                {f.name}: {f.message}
              </p>
            ))}
          </div>
          <div className={styles.fin}>
            {flow.phase === 'done' ? (
              <>
                <span className={cx(styles.pill, failed && styles.bad)}>
                  <Icon name={failed ? 'alert' : 'check'} size={14} strokeWidth={2.5} motion="draw" />
                  {failed ? `${flow.failures.length} not added` : flow.saved.length === 1 ? 'Added' : `${flow.saved.length} added`}
                </span>
                {flow.saved.length === 1 && flow.saved[0] ? (
                  <Link to={`/app/files/${flow.saved[0].id}`} className={styles.open}>
                    Open it
                  </Link>
                ) : (
                  <Link to="/app/library" className={styles.open}>
                    See your files
                  </Link>
                )}
                {failed ? (
                  <Button size="sm" variant="ghost" onClick={dismiss}>
                    Close
                  </Button>
                ) : null}
              </>
            ) : (
              <>
                <span className={styles.file}>{flow.total > 1 ? `File ${flow.index} of ${flow.total}` : flow.name}</span>
                <span className={styles.size}>{flow.total > 1 ? flow.name : sizeText(flow.size)}</span>
              </>
            )}
          </div>
        </>
      )}
      <VisuallyHidden>
        <span role="status">{status}</span>
      </VisuallyHidden>
    </section>
  );
}
