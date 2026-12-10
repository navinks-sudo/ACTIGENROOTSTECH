// Feature 2, Phone scan coach: the camera (or a chosen picture) is measured a few times a second in the browser and the person is told,
// in plain words, what to fix. "Take it" adds the picture like any upload. Nothing here needs an AI engine.
import { Camera, CameraOff, CheckCircle2, ImageUp } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { upload } from '../../api.ts';
import { t } from '../../messages.ts';
import { Link } from '../../router.tsx';
import { Banner, Button, Field, msg } from '../../ui.tsx';
import { grabFrame, loadImage, measureImage, measureSource } from '../../quality/browser.ts';
import { coach, type Quality } from '../../quality/quality.ts';
import styles from './Tool.module.css';

const FEATURE = 2;
const EVERY_MS = 350;
type Living = 'yes' | 'no' | 'unsure';

export function ScanCoach(): ReactNode {
  const video = useRef<HTMLVideoElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [q, setQ] = useState<Quality | null>(null);
  const [living, setLiving] = useState<Living>('unsure');
  const [pct, setPct] = useState<number | null>(null);
  const [saved, setSaved] = useState<FileOut | null>(null);
  const [problem, setProblem] = useState('');

  // The camera: show it, then measure a small copy of the frame a few times a second.
  useEffect(() => {
    const v = video.current;
    if (!stream || !v) return;
    v.srcObject = stream;
    void v.play().catch(() => undefined);
    const timer = window.setInterval(() => {
      if (v.readyState < 2) return;
      try {
        setQ(measureSource(v, v.videoWidth, v.videoHeight, 320));
      } catch {
        // a frame that is not ready yet is skipped
      }
    }, EVERY_MS);
    return () => {
      window.clearInterval(timer);
      for (const tr of stream.getTracks()) tr.stop();
    };
  }, [stream]);
  useEffect(() => () => (picked ? URL.revokeObjectURL(picked.url) : undefined), [picked]);

  const startCamera = async (): Promise<void> => {
    setProblem('');
    setSaved(null);
    setPicked(null);
    setQ(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem('This browser cannot use a camera here. Choose a picture instead.');
      return;
    }
    try {
      // The back camera when the device has one.
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }));
    } catch {
      setProblem('The camera could not be opened. Allow the camera for this site, or choose a picture instead.');
    }
  };
  const stopCamera = (): void => {
    setStream(null);
    setQ(null);
  };
  const choose = async (list: FileList | null): Promise<void> => {
    const f = list?.[0];
    if (!f) return;
    setProblem('');
    setSaved(null);
    setStream(null);
    setQ(null);
    const url = URL.createObjectURL(f);
    setPicked({ file: f, url });
    try {
      setQ(measureImage(await loadImage(url)));
    } catch (e) {
      setProblem(msg(e) || 'This picture could not be measured.');
    }
  };
  const take = async (): Promise<void> => {
    setProblem('');
    setPct(0);
    try {
      const v = video.current;
      const file =
        stream && v
          ? new File([await grabFrame(v)], `Phone scan ${new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '.')}.jpg`, {
              type: 'image/jpeg',
            })
          : picked?.file;
      if (!file) return;
      setSaved(await upload(FEATURE, file, { living }, setPct));
      stopCamera();
      setPicked(null);
    } catch (e) {
      setProblem(msg(e));
    }
    setPct(null);
  };

  const advice = q ? coach(q) : [];
  const good = q !== null && !advice.some((a) => a.hard);
  const live = Boolean(stream) || Boolean(picked);
  return (
    <section className={`${styles.card} ${styles.g8}`} aria-label="Phone scan coach">
      <h2 className={styles.h5}>Take a good scan</h2>
      <p className={styles.small}>
        Your camera is checked on this device a few times a second for light, glare, sharpness, tilt and the page edge. Nothing is sent
        until you press Take it.
      </p>
      <div className={`${styles.line} ${styles.wrap}`}>
        {stream ? (
          <Button icon={CameraOff} onClick={stopCamera}>
            Stop the camera
          </Button>
        ) : (
          <Button kind="primary" icon={Camera} onClick={() => void startCamera()}>
            Use the camera
          </Button>
        )}
        <Button icon={ImageUp} onClick={() => pick.current?.click()}>
          Choose a picture
        </Button>
        <input
          ref={pick}
          className="sr"
          type="file"
          accept="image/*"
          aria-label="Choose a picture"
          tabIndex={-1}
          onChange={(e) => {
            void choose(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      {stream ? <video ref={video} className={styles.coachView} playsInline muted aria-label="What the camera sees" /> : null}
      {picked ? <img className={styles.coachView} src={picked.url} alt={`${picked.file.name}, the picture to check`} /> : null}
      {live && q ? (
        <>
          <p className={styles.line}>
            <b>Quality {q.score} out of 100</b>
          </p>
          {/* only the advice is read out, so a screen reader is not told every new score */}
          <div aria-live="polite">
            {advice.length === 0 ? (
              <Banner tone="ok">Looks good. Take it.</Banner>
            ) : (
              <ul className={styles.coachList}>
                {advice.map((a) => (
                  <li key={a.key} className={a.hard ? undefined : styles.small}>
                    {a.hard ? a.say : `Tip: ${a.say}`}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : live ? (
        <p className={styles.small}>Measuring…</p>
      ) : null}
      {live ? (
        <>
          <Field label={t('upload.living')} hint={t('upload.livingHint')}>
            {(p) => (
              <select
                {...p}
                className="inp"
                value={living}
                onChange={(e) => setLiving(e.target.value === 'yes' ? 'yes' : e.target.value === 'no' ? 'no' : 'unsure')}
              >
                <option value="unsure">{t('upload.unsure')}</option>
                <option value="no">{t('upload.no')}</option>
                <option value="yes">{t('upload.yes')}</option>
              </select>
            )}
          </Field>
          <div className={styles.line}>
            <Button kind="primary" icon={CheckCircle2} disabled={!good} loading={pct !== null} onClick={() => void take()}>
              Take it
            </Button>
            {pct !== null ? (
              <span className={styles.small}>{pct}%</span>
            ) : !good ? (
              <span className={styles.small}>Fix the points above first.</span>
            ) : null}
          </div>
        </>
      ) : null}
      {saved ? (
        <Banner tone="ok" live="polite">
          Saved as {saved.name}. <Link to={`/app/files/${saved.id}`}>{t('upload.open')}</Link>
        </Banner>
      ) : null}
      {problem ? (
        <Banner tone="bad" live="assertive">
          {problem}
        </Banner>
      ) : null}
    </section>
  );
}
