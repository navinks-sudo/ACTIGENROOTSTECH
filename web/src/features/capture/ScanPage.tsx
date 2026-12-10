import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { ProgressBar } from '../../motion/index.ts';
import { useLevel } from '../../session.tsx';
import { Switch } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { adviceFor, checkFrame, lightOf } from './frame.ts';
import { stamped } from './media.ts';
import { Closed, SavedCard, Viewfinder } from './parts.tsx';
import { useSaver } from './save.ts';
import { useCamera, type Camera } from './useCamera.ts';
import s from './Capture.module.css';

const TICK = 250;
/** The time the page must be steady, and well lit, before the photo is taken by itself. */
const HOLD = 1000;
const SAMPLE_WIDTH = 48;

/** Looks at the camera picture four times a second: light, glare and movement. Takes the photo by itself after a second of steady, well-lit picture when `auto` is on. */
function useCoach(camera: Camera, auto: boolean, onSteady: () => void): { text: string; good: boolean; steady: number } {
  const [advice, setAdvice] = useState({ text: 'Looking at the picture…', good: false });
  const [steady, setSteady] = useState(0);
  const fire = useRef(onSteady);
  useEffect(() => {
    fire.current = onSteady;
  });
  const live = camera.state === 'live';
  useEffect(() => {
    if (!live) return;
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    let before: Float32Array | null = null;
    let held = 0;
    let fired = false;
    const id = window.setInterval(() => {
      const v = camera.video.current;
      if (!ctx || !v || v.videoWidth === 0) return;
      const h = Math.max(1, Math.round((SAMPLE_WIDTH * v.videoHeight) / v.videoWidth));
      cv.width = SAMPLE_WIDTH;
      cv.height = h;
      ctx.drawImage(v, 0, 0, SAMPLE_WIDTH, h);
      const light = lightOf(ctx.getImageData(0, 0, SAMPLE_WIDTH, h).data);
      const a = adviceFor(checkFrame(light, SAMPLE_WIDTH, h, before), before === null);
      before = light;
      held = a.good ? held + TICK : 0;
      setAdvice(a);
      setSteady(Math.min(1, held / HOLD));
      if (auto && held >= HOLD && !fired) {
        fired = true;
        fire.current();
      }
    }, TICK);
    return () => window.clearInterval(id);
  }, [live, auto, camera.video]);
  return { ...advice, steady: live ? steady : 0 };
}

interface Shot {
  blob: Blob;
  url: string;
  live: boolean;
}

/** Scan a page (S4-35, left phone): the camera with simple light and movement advice, then the page is filed with the papers. */
export function ScanPage(): ReactNode {
  const level = useLevel();
  const camera = useCamera();
  const saver = useSaver(2);
  const [auto, setAuto] = useState(true);
  const [shot, setShot] = useState<Shot | null>(null);
  const [name, setName] = useState(() => stamped('Scan'));
  const [problem, setProblem] = useState('');
  const native = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const url = shot?.url ?? null;
  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const keep = (blob: Blob, live: boolean): void => {
    camera.stop();
    setProblem('');
    setName(stamped('Scan'));
    setShot({ blob, url: URL.createObjectURL(blob), live });
  };
  const take = async (): Promise<void> => {
    try {
      keep(await camera.grab(), true);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The picture could not be taken.');
    }
  };
  const coach = useCoach(camera, auto, () => void take());
  const picked = (e: ChangeEvent<HTMLInputElement>): void => {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) return setProblem('That is not a picture. Choose a photo of the page.');
    keep(f, false);
  };
  const again = (): void => {
    const live = shot?.live ?? false;
    setShot(null);
    saver.reset();
    if (live) void camera.start();
  };

  const lv = level(2);
  if (lv === undefined) return <PageHeader title="Scan a page" sub="Opening" />;
  if (lv === 'Hidden') return <Closed title="Scan a page" tool={2} />;
  const canRun = lv === 'Full' || lv === 'Limited';

  return (
    <div className={s.page}>
      <PageHeader title="Scan a page" sub="Hold the phone flat above the page." />
      {saver.state === 'done' && saver.saved ? (
        <SavedCard
          saved={saver.saved}
          where="your Documents"
          openLabel="Open the page"
          openTo={`/app/files/${saver.saved.file.id}`}
          again="Scan another page"
          onAgain={() => {
            setShot(null);
            saver.reset();
          }}
        >
          <NotConnected title="Reading the page: not connected">
            No reading engine is switched on, so the words on the page have not been read. Open the page and type them yourself; they are
            saved next to the picture.
          </NotConnected>
        </SavedCard>
      ) : shot ? (
        <div className={s.cols}>
          <div className={s.review}>
            <img src={shot.url} alt="The page you took, before it is saved" />
          </div>
          <div className={s.stack}>
            <div className={s.panel}>
              <h2>Keep this scan?</h2>
              <label className={s.field}>
                <span id="scan-name-label">Name</span>
                <input aria-labelledby="scan-name-label" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              </label>
              <p className={s.small}>It is filed with your papers. The picture is kept exactly as taken.</p>
            </div>
            {saver.state === 'sending' ? <ProgressBar label="Saving the scan" value={saver.pct} showValue /> : null}
            {saver.state === 'failed' ? <p role="alert">{saver.error}</p> : null}
            <div className={s.row}>
              {canRun ? (
                <Button
                  icon="check"
                  state={saver.state === 'sending' ? 'loading' : 'idle'}
                  onClick={() => {
                    const base = name.trim() || stamped('Scan');
                    void saver.save(new File([shot.blob], `${base}.jpg`, { type: 'image/jpeg' }), { kind: 'paper' });
                  }}
                >
                  Use this scan
                </Button>
              ) : (
                <p className={s.small}>Your role can look at pages but not add them.</p>
              )}
              <Button variant="ghost" icon="undo" onClick={again}>
                Take it again
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className={s.cols}>
          <div className={s.stack}>
            <Viewfinder camera={camera} label="Live picture from the camera">
              {camera.state === 'live' ? (
                <span className={s.coach}>
                  <span data-good={coach.good} role="status">
                    {coach.text}
                  </span>
                </span>
              ) : null}
            </Viewfinder>
            {camera.state === 'live' ? (
              <ProgressBar
                label={auto ? 'Steady for 1 second, then it takes the photo.' : 'Holding steady'}
                value={coach.steady * 100}
                tone={coach.good ? 'ok' : 'teal'}
              />
            ) : null}
            {problem ? <p role="alert">{problem}</p> : null}
          </div>
          <div className={s.stack}>
            {canRun ? (
              <>
                <div className={s.panel}>
                  <h2>Take the photo</h2>
                  <div className={s.row}>
                    <Button icon="image" disabled={camera.state !== 'live'} onClick={() => void take()}>
                      Take photo now
                    </Button>
                    {camera.state === 'live' ? (
                      <Button variant="quiet" onClick={camera.stop}>
                        Turn the camera off
                      </Button>
                    ) : null}
                  </div>
                  <Switch on={auto} onChange={setAuto} label="Take the photo by itself when it is steady" />
                  <p className={s.small}>
                    The advice comes from simple checks of light and movement. No AI looks at your page, and nothing leaves your device
                    until you keep the scan.
                  </p>
                </div>
                <div className={s.panel}>
                  <h2>Or use a photo</h2>
                  <div className={s.row}>
                    <Button variant="ghost" icon="image" onClick={() => native.current?.click()}>
                      Take a photo
                    </Button>
                    <Button variant="ghost" icon="upload" onClick={() => chooser.current?.click()}>
                      Choose a photo
                    </Button>
                  </div>
                  <p className={s.small}>“Take a photo” opens the camera app on a phone. On a computer it opens a file chooser.</p>
                  <input
                    ref={native}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    hidden
                    aria-label="Take a photo"
                    onChange={picked}
                  />
                  <input ref={chooser} type="file" accept="image/*" hidden aria-label="Choose a photo" onChange={picked} />
                </div>
              </>
            ) : (
              <div className={s.panel}>
                <p>
                  <Icon name="eye" size={16} /> Your role can look at pages but not add them.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
