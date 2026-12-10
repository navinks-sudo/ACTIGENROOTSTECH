import { useEffect, useRef, useState, type ReactNode } from 'react';
import { people, type PersonOut } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { usePrefersReducedMotion } from '../../motion/preference.tsx';
import { Consent, ImaginedPreview, SelfieBox, usePreviewRun } from '../roots/Imagine.tsx';
import { SampleTags, Thumbs } from '../roots/kit.tsx';
import { PICTURES } from '../roots/pictures.ts';
import k from '../roots/Roots.module.css';
import { EDWARD, ERAS, FACE_STOPS, FEATURES, lifeStage, promptFor, type FaceStop } from './sample.ts';
import t from './TimeLens.module.css';

const imgOf = (f: FaceStop): string => PICTURES[f.pic].src;

function Face({ stop, label }: { stop: FaceStop; label?: string }): ReactNode {
  return (
    <figure className={t.face}>
      <span className={t.crop} style={cssVars({ '--x': `${stop.x}%`, '--y': `${stop.y}%`, '--z': stop.zoom })}>
        <img src={imgOf(stop)} alt="" />
      </span>
      <figcaption>{label ?? `${stop.name} · ${stop.year}`}</figcaption>
    </figure>
  );
}

/** Edward at any age: a year slider, then a preview of the steps. */
export function GrandpaTab(): ReactNode {
  const [year, setYear] = useState(2030);
  const run = usePreviewRun();
  const age = year - EDWARD.born;
  return (
    <div className={t.cols}>
      <section className={k.panel} aria-label="The photo">
        <figure className={k.figure}>
          <img className={t.photo} src={PICTURES.edward.src} alt={PICTURES.edward.alt} />
          <figcaption className={k.caption}>{EDWARD.caption}</figcaption>
        </figure>
      </section>
      <section className={k.panel} aria-label="Pick a year">
        <h2>Pick a year</h2>
        <p>
          How would Edward look at any age? Born {EDWARD.born}, photographed in {EDWARD.photoYear}.
        </p>
        <label>
          <span className={k.small}>Year</span>
          <input
            className={k.range}
            type="range"
            min={1915}
            max={2030}
            value={year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              run.reset();
            }}
          />
        </label>
        <p className={k.big}>
          {year} · Edward would be {age}
        </p>
        <p className={k.small}>{lifeStage(age)}</p>
        <Button icon="sparkle" onClick={run.run}>
          Show Edward in this year
        </Button>
        <ImaginedPreview
          state={run.state}
          src={PICTURES.edward.src}
          alt=""
          what={`Edward at ${age}, in ${year}`}
          prompt={promptFor.grandpa(age, year)}
        />
      </section>
    </div>
  );
}

/** You, at any age: your own face, with consent, never uploaded. */
export function MeTab(): ReactNode {
  const [selfie, setSelfie] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [born, setBorn] = useState(1984);
  const [year, setYear] = useState(2080);
  const run = usePreviewRun();
  const age = year - born;
  return (
    <div className={t.cols}>
      <section className={k.panel} aria-label="Your photo">
        <h2>Your photo</h2>
        <SelfieBox
          value={selfie}
          onChange={(u) => {
            setSelfie(u);
            run.reset();
          }}
          label="Add a clear photo of your face"
        />
        <Consent checked={ok} onChange={setOk}>
          This is my own face, or I have the agreement of the person in it
        </Consent>
      </section>
      <section className={k.panel} aria-label="Pick a year">
        <h2>Pick a year</h2>
        <label>
          <span className={k.small}>Born in </span>
          <input type="number" min={1920} max={2025} value={born} onChange={(e) => setBorn(Number(e.target.value))} className={t.num} />
        </label>
        <label>
          <span className={k.small}>Year</span>
          <input
            className={k.range}
            type="range"
            min={2025}
            max={2090}
            value={year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              run.reset();
            }}
          />
        </label>
        <p className={k.big}>
          In {year} you would be {age}
        </p>
        <Button icon="sparkle" disabled={!ok || !selfie} onClick={run.run}>
          Show me in this year
        </Button>
        {!ok || !selfie ? (
          <p className={k.hint}>Add your photo and tick the box first. Time Lens only ages your own face, or someone who has agreed.</p>
        ) : null}
        {selfie ? (
          <ImaginedPreview state={run.state} src={selfie} alt="Your photo" what={`You at ${age}, in ${year}`} prompt={promptFor.me(age)} />
        ) : null}
      </section>
    </div>
  );
}

/** You, restyled as a photograph of an ancestor's time. */
export function EraTab(): ReactNode {
  const [id, setId] = useState(ERAS[0]?.id ?? 'wedding');
  const [selfie, setSelfie] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const run = usePreviewRun();
  const era = ERAS.find((e) => e.id === id) ?? ERAS[0];
  if (!era) return null;
  return (
    <div className={t.cols}>
      <section className={k.panel} aria-label="Choose a time">
        <h2>1. Choose an ancestor’s time</h2>
        <Thumbs
          items={ERAS.map((e) => ({ id: e.id, label: e.label, src: PICTURES[e.pic].src }))}
          value={id}
          onChange={(v) => {
            setId(v);
            run.reset();
          }}
          label="Choose a time"
        />
        <h2 className={t.gap}>2. Add your photo</h2>
        <SelfieBox value={selfie} onChange={setSelfie} label="Add your photo" />
        <Consent checked={ok} onChange={setOk}>
          This is my own face, or I have the agreement of the person in it
        </Consent>
      </section>
      <section className={k.panel} aria-label="Make it">
        <h2>3. Make it</h2>
        <p>Your face, with the hairstyle, clothes and photo style of the time, taken from your own family’s real photos.</p>
        <figure className={k.figure}>
          <img className={t.photo} src={PICTURES[era.pic].src} alt={PICTURES[era.pic].alt} />
          <figcaption className={k.caption}>{era.caption}</figcaption>
        </figure>
        <Button icon="sparkle" disabled={!ok || !selfie} onClick={run.run}>
          Show me in their time
        </Button>
        {selfie ? (
          <ImaginedPreview
            state={run.state}
            src={selfie}
            alt="Your photo"
            what={`You in ${era.year}`}
            prompt={promptFor.era(era.year, era.caption)}
          />
        ) : (
          <p className={k.hint}>Add your photo and tick the box first.</p>
        )}
      </section>
    </div>
  );
}

/** You and an ancestor at the same age, side by side. */
export function SameAgeTab(): ReactNode {
  const [id, setId] = useState(ERAS[0]?.id ?? 'wedding');
  const [selfie, setSelfie] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [born, setBorn] = useState(1984);
  const run = usePreviewRun();
  const era = ERAS.find((e) => e.id === id) ?? ERAS[0];
  if (!era) return null;
  const when = born + era.age;
  return (
    <div className={t.cols}>
      <section className={k.panel} aria-label="Choose a photo">
        <h2>Choose a family photo</h2>
        <Thumbs
          items={ERAS.map((e) => ({ id: e.id, label: `${e.who}, ${e.age}`, src: PICTURES[e.pic].src }))}
          value={id}
          onChange={(v) => {
            setId(v);
            run.reset();
          }}
          label="Choose a photo"
        />
        <p className={k.hint}>
          {era.who} was about {era.age} in this photo ({era.year}).
        </p>
        <label>
          <span className={k.small}>You were born in </span>
          <input type="number" min={1920} max={2025} value={born} onChange={(e) => setBorn(Number(e.target.value))} className={t.num} />
        </label>
        <p className={k.big}>
          You were {era.age} in {when}
        </p>
      </section>
      <section className={k.panel} aria-label="Side by side">
        <div className={t.pair}>
          <figure>
            <img src={PICTURES[era.pic].src} alt={PICTURES[era.pic].alt} />
            <figcaption>
              {era.who}, {era.age} · {era.year}
            </figcaption>
          </figure>
          <figure>
            <SelfieBox value={selfie} onChange={setSelfie} label="Add your photo" />
            <figcaption>
              You, {era.age} · {when}
            </figcaption>
          </figure>
        </div>
        <Consent checked={ok} onChange={setOk}>
          This is my own face, or I have the agreement of the person in it
        </Consent>
        <Button icon="compare" disabled={!ok || !selfie} onClick={run.run}>
          Show us side by side
        </Button>
        {selfie ? (
          <ImaginedPreview
            state={run.state}
            src={selfie}
            alt="Your photo"
            what={`You at ${era.age}, beside ${era.who}`}
            prompt={promptFor.same(era.age, era.caption)}
          />
        ) : null}
      </section>
    </div>
  );
}

/** Who has agreed to be in a family face timeline. Real: it reads the space's own face permissions. Nothing is matched. */
function Agreed({ mayFaces }: { mayFaces: boolean }): ReactNode {
  const q = useData(() => call(people.list, { limit: 200, offset: 0 }), 'timelens-people');
  const cols: readonly Column<PersonOut>[] = [
    {
      id: 'n',
      header: 'Person',
      cell: (p) => (
        <span className={k.row}>
          <Icon name="user" size={18} />
          <b>{p.masked ? 'Private (may be alive)' : p.name}</b>
        </span>
      ),
      sortValue: (p) => (p.masked ? '' : p.name),
      sortWords: ['A to Z', 'Z to A'],
    },
    {
      id: 'f',
      header: 'In a face timeline',
      cell: (p) =>
        p.masked ? (
          <Chip tone="amber">Hidden</Chip>
        ) : (
          <Chip tone={p.facePermission ? 'ok' : 'neutral'}>{p.facePermission ? 'Agreed' : 'Not agreed'}</Chip>
        ),
      sortValue: (p) => (p.facePermission ? 0 : 1),
      sortWords: ['agreed first', 'not agreed first'],
    },
  ];
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  return (
    <section className={k.panel} aria-labelledby="agreed-title">
      <div className={k.between}>
        <h2 id="agreed-title">Who can join a face timeline</h2>
        <Chip tone="ok">Yours</Chip>
      </div>
      <p>
        Only people who have agreed. A person who may be alive is never matched or shown until they say yes.
        {mayFaces ? (
          <>
            {' '}
            You can change this on <Link to="/app/faces">Faces</Link>.
          </>
        ) : null}
      </p>
      <Collection<PersonOut>
        id="timelens-agreed"
        label="Who can join"
        items={q.data?.people ?? []}
        loading={q.status === 'loading' && !q.data}
        defaultView="table"
        mirrorUrl={false}
        getKey={(p) => p.id}
        getLabel={(p) => (p.masked ? 'Private person' : p.name)}
        columns={cols}
        empty={<p>No people yet.</p>}
        renderCard={(p) => (
          <CollectionCard
            title={p.masked ? 'Private (may be alive)' : p.name}
            icon="user"
            facts={[p.facePermission ? 'Agreed' : 'Not agreed']}
          />
        )}
        renderThumb={(p) => <CollectionThumb caption={p.masked ? 'Private' : p.name} icon="user" />}
      />
    </section>
  );
}

/** The Walsh face from 1880 to 1946, cross-faded as you slide. The faces are cut from the example photos. */
export function TimelineTab({ mayFaces }: { mayFaces: boolean }): ReactNode {
  const reduced = usePrefersReducedMotion();
  const [pos, setPos] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearInterval(timer.current), []);
  const last = FACE_STOPS.length - 1;
  const from = Math.min(last - 1, Math.floor(pos));
  const mix = pos - from;
  const a = FACE_STOPS[from];
  const b = FACE_STOPS[from + 1];
  const play = (): void => {
    window.clearInterval(timer.current);
    if (reduced) return setPos(last);
    setPos(0);
    timer.current = window.setInterval(
      () =>
        setPos((p) => {
          if (p >= last) {
            window.clearInterval(timer.current);
            return last;
          }
          return Math.min(last, p + 0.02);
        }),
      30,
    );
  };
  if (!a || !b) return null;
  const now = mix < 0.5 ? a : b;
  return (
    <div className={k.stack}>
      <section className={k.panel} aria-label="Family face timeline">
        <div className={k.between}>
          <h2>The Walsh face, 1880 to 1946</h2>
          <SampleTags />
        </div>
        <div className={t.blend}>
          <span className={t.layer}>
            <Face stop={a} label={`${a.name} · ${a.year}`} />
          </span>
          <span className={t.layer2} style={cssVars({ '--o': mix })}>
            <Face stop={b} label={`${b.name} · ${b.year}`} />
          </span>
          <span className={k.stamp}>AI imagined between the photos</span>
        </div>
        <label>
          <span className={k.small}>Slide through the years</span>
          <input
            className={k.range}
            type="range"
            min={0}
            max={last}
            step={0.01}
            value={pos}
            onChange={(e) => setPos(Number(e.target.value))}
            aria-valuetext={`${now.name}, ${now.year}`}
          />
        </label>
        <div className={k.row}>
          <Button icon="play" variant="ghost" onClick={play}>
            Play
          </Button>
          <span className={k.small}>
            Now near: {now.name}, {now.year}
          </span>
        </div>
        <div className={t.strip} role="list" aria-label="The people in the timeline">
          {FACE_STOPS.map((s) => (
            <span role="listitem" key={s.id}>
              <Face stop={s} />
            </span>
          ))}
        </div>
        <p className={k.hint}>
          The faces between the photos are blended, not real. Real photos are never changed. Add your own photo in the other tabs to see
          yourself next to them. Relatives who may be alive join only with their agreement.
        </p>
      </section>
      <Agreed mayFaces={mayFaces} />
    </div>
  );
}

/** Whose features does Edward have? A gentle hint, labelled for fun. */
export function WhoseTab(): ReactNode {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const go = (): void => {
    setBusy(true);
    timer.current = window.setTimeout(() => {
      setDone(true);
      setBusy(false);
    }, 900);
  };
  return (
    <section className={k.panel} aria-label="Whose features">
      <div className={k.between}>
        <h2>Whose features does Edward have?</h2>
        <Button icon="face" state={busy ? 'loading' : 'idle'} disabled={done} onClick={go}>
          {done ? 'Compared' : 'Compare faces'}
        </Button>
      </div>
      <p>Compares eyes, nose, mouth and face shape across the family’s photos. A gentle hint for fun, not evidence.</p>
      <SampleTags />
      {done ? (
        <div className={t.whose}>
          {FEATURES.map(([part, pct, from]) => {
            const s = FACE_STOPS.find((x) => x.id === from);
            return (
              <div key={part} className={t.whoseRow}>
                <b>{part}</b>
                <span className={k.bar} style={cssVars({ '--w': `${pct}%` })}>
                  <i />
                </span>
                <span>
                  {pct}% like {s?.name}
                </span>
                {s ? (
                  <span className={t.mini}>
                    <Face stop={s} label={s.name} />
                  </span>
                ) : null}
              </div>
            );
          })}
          <p>
            Edward’s eyes and face shape are closest to his father James; his nose and ears are closer to his great-grandfather Patrick.
            Only people who have agreed are ever compared.
          </p>
        </div>
      ) : null}
    </section>
  );
}
