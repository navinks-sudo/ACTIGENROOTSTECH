import { useState, type ReactNode } from 'react';
import { ProgressBar } from '../../motion/index.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { Button } from '../../ui/Button.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { QUESTIONS } from '../capture/RecordStoryPage.tsx';
import { clock, stamped } from '../capture/media.ts';
import { Closed, LiveBars, SavedCard } from '../capture/parts.tsx';
import { useSaver } from '../capture/save.ts';
import { useRecorder } from '../capture/useRecorder.ts';
import c from '../capture/Capture.module.css';
import s from './SpaceTools.module.css';

const WORDS = {
  6: { title: 'Family interview', sub: 'Record a talk with a relative. The questions are there if you need them.', name: 'Interview' },
  7: { title: 'Event recording', sub: 'Record a gathering, a speech or a service, start to finish.', name: 'Event' },
} as const;
const extOf = (type: string): string => (type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm');

/** Family interview (6) and Event recording (7): the microphone through the browser, with pause, a sound meter and a clock; saved as a tape through the normal upload. */
export function RecordPage({ n }: { n: 6 | 7 }): ReactNode {
  const w = WORDS[n];
  const level = useLevel();
  const rec = useRecorder();
  const saver = useSaver(n);
  const [name, setName] = useState(() => stamped(w.name));
  const [asked, setAsked] = useState<readonly string[]>([]);
  const [questions, setQuestions] = useState<readonly string[]>(QUESTIONS);
  const [mine, setMine] = useState('');

  const lv = level(n);
  if (lv === undefined) return <PageHeader title={w.title} sub="Opening" />;
  if (lv === 'Hidden') return <Closed title={w.title} tool={n} />;
  const canRun = lv === 'Full' || lv === 'Limited';
  const live = rec.state === 'recording' || rec.state === 'paused';

  const keep = (): void => {
    if (!rec.take) return;
    const type = rec.take.blob.type || 'audio/webm';
    void saver.save(new File([rec.take.blob], `${name.trim() || stamped(w.name)}.${extOf(type)}`, { type }));
  };
  const again = (): void => {
    saver.reset();
    rec.discard();
    setAsked([]);
    setName(stamped(w.name));
  };
  const addQuestion = (): void => {
    const q = mine.trim();
    if (q && !questions.includes(q)) setQuestions([...questions, q]);
    setMine('');
  };

  return (
    <div className={c.page}>
      <PageHeader title={w.title} sub={w.sub} />
      {saver.state === 'done' && saver.saved ? (
        <SavedCard
          saved={saver.saved}
          where="your Audio"
          openLabel="Open the recording"
          openTo={`/app/files/${saver.saved.file.id}`}
          again="Record another"
          onAgain={again}
        >
          <NotConnected title="Writing it down: not connected">
            No speech engine is switched on, so the words have not been written out. Open the recording and type them yourself.
          </NotConnected>
        </SavedCard>
      ) : (
        <div className={c.cols}>
          <div className={c.stack}>
            <LiveBars levels={rec.levels} active={rec.state === 'recording'} />
            {rec.state === 'stopped' && rec.take ? (
              <div className={c.panel}>
                <h2>Listen back, then keep it</h2>
                <audio className={c.player} controls src={rec.take.url} aria-label="Your recording, before it is saved" />
                <p className={c.small}>Length: {clock(rec.take.seconds)}. Nothing has left your device yet.</p>
                <label className={c.field}>
                  <span>Name</span>
                  <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
                </label>
                {saver.state === 'sending' ? <ProgressBar label="Saving the recording" value={saver.pct} showValue /> : null}
                {saver.state === 'failed' ? (
                  <p role="alert">
                    {saver.error} Your recording is still here.{' '}
                    <a href={rec.take.url} download={`${name.trim() || w.name}.${extOf(rec.take.blob.type)}`}>
                      Save a copy to your device
                    </a>
                    .
                  </p>
                ) : null}
                <div className={c.row}>
                  <Button icon="check" state={saver.state === 'sending' ? 'loading' : 'idle'} onClick={keep}>
                    {saver.state === 'failed' ? 'Try again' : 'Keep this recording'}
                  </Button>
                  <Button variant="ghost" icon="undo" onClick={again}>
                    Record it again
                  </Button>
                </div>
              </div>
            ) : (
              <div className={c.recWrap}>
                <p className={c.clock} role="timer" aria-label="Time recorded">
                  {clock(rec.seconds)}
                </p>
                {canRun ? (
                  <div className={c.row}>
                    {live ? (
                      <>
                        {rec.state === 'paused' ? (
                          <Button icon="play" onClick={rec.resume}>
                            Carry on
                          </Button>
                        ) : (
                          <Button variant="ghost" icon="pause" onClick={rec.pause}>
                            Pause
                          </Button>
                        )}
                        <Button variant="danger" icon="check" onClick={rec.stop}>
                          Stop
                        </Button>
                      </>
                    ) : (
                      <Button icon="mic" state={rec.state === 'asking' ? 'loading' : 'idle'} onClick={() => void rec.start()}>
                        Start recording
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className={c.small}>Your role cannot record. You can listen to recordings in Audio.</p>
                )}
                <p className={c.small} role="status">
                  {rec.state === 'asking'
                    ? 'Waiting for you to allow the microphone…'
                    : rec.state === 'recording'
                      ? 'Recording. Stay on this page until you have kept it.'
                      : rec.state === 'paused'
                        ? 'Paused. The clock waits; Carry on adds to the same recording.'
                        : rec.state === 'unavailable'
                          ? ''
                          : 'Press Start and begin.'}
                </p>
                {rec.state === 'unavailable' ? (
                  <p role="alert">
                    {rec.why} <Link to="/app/add">Add a recording</Link>
                  </p>
                ) : null}
              </div>
            )}
          </div>
          <div className={c.stack}>
            {n === 6 ? (
              <div className={c.panel}>
                <h2>Questions to ask</h2>
                <p className={c.small}>Tick a question once it is asked. They are only ideas: follow the talk.</p>
                <ul className={s.checklist}>
                  {questions.map((q) => (
                    <li key={q}>
                      <label>
                        <input
                          type="checkbox"
                          checked={asked.includes(q)}
                          onChange={(e) => setAsked(e.target.checked ? [...asked, q] : asked.filter((x) => x !== q))}
                        />
                        <span>{q}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className={c.row}>
                  <label className={c.field}>
                    <span>Your own question</span>
                    <input
                      value={mine}
                      maxLength={160}
                      onChange={(e) => setMine(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') addQuestion();
                      }}
                    />
                  </label>
                  <Button variant="ghost" size="sm" icon="plus" disabled={!mine.trim()} onClick={addQuestion}>
                    Add
                  </Button>
                </div>
              </div>
            ) : (
              <div className={c.panel}>
                <h2>Before the event starts</h2>
                <ul className={c.tips}>
                  <li>Tell the room it is being recorded, and stop if someone asks you to.</li>
                  <li>Put the device near the person speaking, away from speakers and music.</li>
                  <li>Pause during breaks; Carry on keeps it all in one recording.</li>
                </ul>
              </div>
            )}
            <div className={c.panel}>
              <h2>Where it goes</h2>
              <p className={c.small}>
                Kept recordings go to your Audio, private until the Owner says nobody in them may be alive. Your original is never changed.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
