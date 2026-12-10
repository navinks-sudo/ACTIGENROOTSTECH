import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { library } from '../../../../shared/contract/library.ts';
import { call, contentUrl } from '../../api.ts';
import { ProgressBar } from '../../motion/index.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { ErrorState, Switch, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { placeNote, stamped } from './media.ts';
import { Closed, SavedCard, Viewfinder } from './parts.tsx';
import { useSaver } from './save.ts';
import { useCamera } from './useCamera.ts';
import s from './Capture.module.css';

/** The phone's place, asked for only when the person has switched it on. */
function whereAmI(): Promise<{ lat: number; lon: number; acc: number | null }> {
  return new Promise((ok, no) => {
    if (!('geolocation' in navigator)) return no(new Error('This browser cannot tell where you are.'));
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }),
      (e) => no(new Error(e.code === 1 ? 'You did not allow the location.' : 'The location could not be found.')),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

const TIPS: readonly (readonly [Parameters<typeof Icon>[0]['name'], string])[] = [
  ['sun', 'Stand so the light comes from the side. Low sun shows the carving best.'],
  ['crop', 'Fit the whole stone in the frame, with a bit of grass.'],
  ['eye', 'Take one close photo of any worn line.'],
  ['pin', 'Allow the location if you want the grave found again. This is optional.'],
];

/** The photos already in the space, so a stone photographed earlier can be opened here. */
function Earlier(): ReactNode {
  const q = useData(() => call(library.files, { limit: 12, offset: 0, kind: 'photo' }), 'stone-photos');
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  const files = q.data?.files ?? [];
  return (
    <section className={s.panel} aria-labelledby="earlier-title">
      <h2 id="earlier-title">Photos you already have</h2>
      {q.status === 'loading' && !q.data ? <p className={s.small}>Loading</p> : null}
      {q.data && files.length === 0 ? <p className={s.small}>No photos yet. The first one you take appears here.</p> : null}
      {files.length > 0 ? (
        <ul className={s.photos}>
          {files.map((f) => (
            <li key={f.id}>
              <Link to={`/app/headstone/${f.id}`} aria-label={`Open ${f.name}`}>
                <img src={contentUrl(f.id)} alt="" loading="lazy" />
                <span>{f.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {(q.data?.total ?? 0) > files.length ? (
        <p className={s.small}>
          <Link to="/app/photos">See all {q.data?.total} photos</Link>
        </p>
      ) : null}
    </section>
  );
}

/** Read a headstone (S4-17 on a computer, S4-20 on a phone): take or choose the photo of a stone and keep it. Reading the worn letters is not connected. */
export function HeadstonePage(): ReactNode {
  const level = useLevel();
  const camera = useCamera();
  const saver = useSaver(3);
  const [light, setLight] = useState(true);
  const [gps, setGps] = useState(false);
  const [cemetery, setCemetery] = useState('');
  const [problem, setProblem] = useState('');
  const native = useRef<HTMLInputElement>(null);
  const chooser = useRef<HTMLInputElement>(null);

  const keep = async (blob: Blob, base: string): Promise<void> => {
    camera.stop();
    setProblem('');
    const parts: string[] = [];
    if (cemetery.trim()) parts.push(`Cemetery: ${cemetery.trim().slice(0, 120)}.`);
    if (gps) {
      try {
        const p = await whereAmI();
        parts.push(placeNote(p.lat, p.lon, p.acc));
      } catch (e) {
        setProblem(`${e instanceof Error ? e.message : 'The location could not be found.'} The photo is saved without a place.`);
      }
    }
    const type = blob.type || 'image/jpeg';
    await saver.save(new File([blob], `${base}.${type.includes('png') ? 'png' : 'jpg'}`, { type }), { note: parts.join(' ') });
  };
  const take = async (): Promise<void> => {
    try {
      await keep(await camera.grab(), stamped('Headstone'));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The picture could not be taken.');
    }
  };
  const picked = (e: ChangeEvent<HTMLInputElement>): void => {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) return setProblem('That is not a picture. Choose a photo of the stone.');
    void keep(f, f.name.replace(/\.[^.]+$/, '') || stamped('Headstone'));
  };

  const lv = level(3);
  if (lv === undefined) return <PageHeader title="Read a headstone" sub="Opening" />;
  if (lv === 'Hidden') return <Closed title="Read a headstone" tool={3} />;
  const canRun = lv === 'Full' || lv === 'Limited';
  const sending = saver.state === 'sending';

  return (
    <div className={s.page}>
      <PageHeader title="Read a headstone" sub="Light from the side works best. Take a photo or choose one you already have." />
      {saver.state === 'done' && saver.saved ? (
        <SavedCard
          saved={saver.saved}
          where="your Photos"
          openLabel="See the headstone page"
          openTo={`/app/headstone/${saver.saved.file.id}`}
          again="Photograph another stone"
          onAgain={saver.reset}
        >
          {problem ? <p role="alert">{problem}</p> : null}
        </SavedCard>
      ) : !canRun ? (
        <div className={s.panel}>
          <p>
            <Icon name="eye" size={16} /> Your role can look at headstone photos but not add them.
          </p>
        </div>
      ) : (
        <div className={s.cols}>
          <div className={s.stack}>
            <Viewfinder camera={camera} label="Live picture from the camera">
              {light && camera.state === 'live' ? <span className={s.rake} aria-hidden="true" /> : null}
            </Viewfinder>
            {sending ? <ProgressBar label="Saving the photo" value={saver.pct} showValue /> : null}
            {saver.state === 'failed' ? <p role="alert">{saver.error}</p> : null}
            {problem ? <p role="alert">{problem}</p> : null}
          </div>
          <div className={s.stack}>
            <div className={s.panel}>
              <h2>For a good read</h2>
              <ul className={s.tips}>
                {TIPS.map(([icon, text]) => (
                  <li key={text}>
                    <Icon name={icon} size={16} />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={s.panel}>
              <Switch on={light} onChange={setLight} label="Light-from-the-side tip" />
              <p className={s.small}>
                {light
                  ? 'Shows where to hold a torch or phone light: low, at one side, so the carving throws a shadow. It is a guide on the screen; it does not change your photo.'
                  : 'Off.'}
              </p>
              <Switch on={gps} onChange={setGps} label="Save the place with this photo (GPS), optional" />
              <p className={s.small}>
                {gps
                  ? 'When you take or choose a photo your device is asked where you are. The place is written into the photo’s note.'
                  : 'Off. No place is asked for or saved.'}
              </p>
              <label className={s.field}>
                <span id="stone-cem-label">Cemetery (optional)</span>
                <input
                  aria-labelledby="stone-cem-label"
                  value={cemetery}
                  maxLength={120}
                  placeholder="For example, St Mary’s churchyard"
                  onChange={(e) => setCemetery(e.target.value)}
                />
              </label>
            </div>
            <div className={s.row}>
              <Button icon="image" disabled={camera.state !== 'live' || sending} onClick={() => void take()}>
                Take photo now
              </Button>
              <Button variant="ghost" icon="image" disabled={sending} onClick={() => native.current?.click()}>
                Take a photo
              </Button>
              <Button variant="ghost" icon="upload" disabled={sending} onClick={() => chooser.current?.click()}>
                Choose a photo
              </Button>
              {camera.state === 'live' ? (
                <Button variant="quiet" onClick={camera.stop}>
                  Turn the camera off
                </Button>
              ) : null}
              <input ref={native} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={picked} />
              <input ref={chooser} type="file" accept="image/*" hidden aria-label="Choose a photo" onChange={picked} />
            </div>
            <p className={s.small}>
              “Take photo now” uses the camera shown on the left. “Take a photo” opens the camera app on a phone; on a computer it opens a
              file chooser. Reading the worn letters is not connected yet, so the photo is kept for you to look at and type up.
            </p>
          </div>
        </div>
      )}
      <Earlier />
    </div>
  );
}
