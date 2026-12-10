import { useState, type ReactNode } from 'react';
import { ProgressBar } from '../../motion/index.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { clock, stamped } from './media.ts';
import { Closed, LiveBars, SavedCard } from './parts.tsx';
import { useSaver } from './save.ts';
import { useRecorder } from './useRecorder.ts';
import s from './Capture.module.css';

/** Questions to start a talk. They are only suggestions: the person can ignore them. */
export const QUESTIONS: readonly string[] = [
  'Who taught you to cook?',
  'What is your earliest memory of home?',
  'What was school like for you?',
  'How did you meet the person you married?',
  'What work did your parents do?',
  'Which family story do you wish more people knew?',
  'What was a holiday like when you were small?',
  'Who did you look up to most, and why?',
];

/** Record a story (S4-36, left phone): the microphone through the browser, a take to hear, then a save as a recording. */
export function RecordStoryPage(): ReactNode {
  const level = useLevel();
  const rec = useRecorder();
  const saver = useSaver(6);
  const [q, setQ] = useState(0);
  const [name, setName] = useState(() => stamped('Story'));

  const lv = level(6);
  if (lv === undefined) return <PageHeader title="Record a story" sub="Opening" />;
  if (lv === 'Hidden') return <Closed title="Record a story" tool={6} />;
  const canRun = lv === 'Full' || lv === 'Limited';
  const recording = rec.state === 'recording';

  const send = (): void => {
    if (!rec.take) return;
    const base = name.trim() || stamped('Story');
    const type = rec.take.blob.type || 'audio/webm';
    void saver.save(new File([rec.take.blob], `${base}.${type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'}`, { type }));
  };
  const reset = (): void => {
    saver.reset();
    rec.discard();
    setName(stamped('Story'));
  };

  return (
    <div className={s.page}>
      <PageHeader title="Record a story" sub="Questions are optional." />
      {saver.state === 'done' && saver.saved ? (
        <SavedCard
          saved={saver.saved}
          where="your Audio"
          openLabel="Open the recording"
          openTo={`/app/files/${saver.saved.file.id}`}
          again="Record another story"
          onAgain={reset}
        >
          <NotConnected title="Writing it down: not connected">
            No speech engine is switched on, so the words have not been written out. Open the recording and type them yourself. Start a line
            with a time, like 0:45, and the transcript follows the recording as it plays.
          </NotConnected>
        </SavedCard>
      ) : (
        <div className={s.cols}>
          <div className={s.stack}>
            <LiveBars levels={rec.levels} active={recording} />
            {rec.state === 'stopped' && rec.take ? (
              <div className={s.panel}>
                <h2>Listen back, then keep it</h2>
                <audio className={s.player} controls src={rec.take.url} aria-label="Your recording, before it is saved" />
                <p className={s.small}>Length: {clock(rec.take.seconds)}. Nothing has left your device yet.</p>
                <label className={s.field}>
                  <span id="story-name-label">Name</span>
                  <input aria-labelledby="story-name-label" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
                </label>
                {saver.state === 'sending' ? <ProgressBar label="Saving the recording" value={saver.pct} showValue /> : null}
                {saver.state === 'failed' ? (
                  <p role="alert">
                    {saver.error} Your recording is still here. Try again, or{' '}
                    <a href={rec.take.url} download={`${name.trim() || 'Story'}.webm`}>
                      save a copy to your device
                    </a>
                    .
                  </p>
                ) : null}
                <div className={s.row}>
                  <Button icon="check" state={saver.state === 'sending' ? 'loading' : 'idle'} onClick={send}>
                    {saver.state === 'failed' ? 'Try again' : 'Keep this recording'}
                  </Button>
                  <Button variant="ghost" icon="undo" onClick={reset}>
                    Record it again
                  </Button>
                </div>
              </div>
            ) : (
              <div className={s.recWrap}>
                <p className={s.clock} role="timer" aria-label="Time recorded">
                  {clock(rec.seconds)}
                </p>
                {canRun ? (
                  <button
                    type="button"
                    className={s.rec}
                    data-on={recording}
                    aria-label={recording ? 'Stop recording' : 'Start recording'}
                    disabled={rec.state === 'asking'}
                    onClick={() => (recording ? rec.stop() : void rec.start())}
                  />
                ) : (
                  <p className={s.small}>Your role cannot record stories.</p>
                )}
                <p className={s.small} role="status">
                  {rec.state === 'asking'
                    ? 'Waiting for you to allow the microphone…'
                    : recording
                      ? 'Recording. Press the square to stop. Stay on this page until you have kept it.'
                      : rec.state === 'unavailable'
                        ? ''
                        : 'Press the red button and start talking.'}
                </p>
                {rec.state === 'unavailable' ? (
                  <p role="alert">
                    {rec.why} <Link to="/app/add">Add a recording</Link>
                  </p>
                ) : null}
              </div>
            )}
          </div>
          <div className={s.stack}>
            <div className={s.question}>
              <span className={s.small}>A question to start with</span>
              <b>{QUESTIONS[q % QUESTIONS.length]}</b>
              <div className={s.row}>
                <Button variant="ghost" size="sm" icon="refresh" onClick={() => setQ(q + 1)}>
                  Another question
                </Button>
              </div>
            </div>
            <div className={s.panel}>
              <h2>Before you start</h2>
              <ul className={s.tips}>
                <li>
                  <Icon name="user" size={16} />
                  <span>Ask first. Only record someone who knows and agrees.</span>
                </li>
                <li>
                  <Icon name="lock" size={16} />
                  <span>A recording counts as a person who may be alive. It stays private until the Owner says it is safe to show.</span>
                </li>
                <li>
                  <Icon name="mic" size={16} />
                  <span>The recording stays on this device until you keep it. Your original is never changed.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
