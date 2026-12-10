import { useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { contentUrl } from '../../api.ts';
import { ErrorState } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { useAccess } from '../roots/access.ts';
import { Consent, Guardrails, ImaginedPreview, usePreviewRun } from '../roots/Imagine.tsx';
import { Denied, RootsNav, SampleStrip, Thumbs, pageById } from '../roots/kit.tsx';
import { PICTURES, type PictureKey } from '../roots/pictures.ts';
import k from '../roots/Roots.module.css';
import { YourPhotos, livingWord, mayUseFaces } from '../roots/YourPhotos.tsx';
import { BLOCKED, DANCES, EFFECTS, FUN_PHOTOS, SONGS, promptFor, type Effect, type EffectId } from './sample.ts';
import m from './MemoryFun.module.css';

const page = pageById('memory-fun');

/** Memory Fun: make an old photo live, talk, sing or dance, for the family only. A preview of the steps; nothing is made until a picture engine is connected. */
export function MemoryFunPage(): ReactNode {
  const { loading, error, reload, may, pages } = useAccess();
  const [photo, setPhoto] = useState<PictureKey>('edward');
  const [mine, setMine] = useState<FileOut | null>(null);
  const [effect, setEffect] = useState<EffectId>('live');
  const [song, setSong] = useState(SONGS[0] ?? '');
  const [dance, setDance] = useState(DANCES[0] ?? '');
  const [text, setText] = useState('');
  const [ok, setOk] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const run = usePreviewRun();
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageHeader title="Memory Fun" sub="Opening" />;
  if (!page.tools.some(may)) return <Denied page={page} />;
  const effects = EFFECTS.filter((e) => e.tools.some(may));
  const fx = effects.find((e) => e.id === effect) ?? effects[0];
  const chosen = FUN_PHOTOS.find((p) => p.id === photo) ?? FUN_PHOTOS[0];
  const src = mine ? contentUrl(mine.id) : PICTURES[photo].src;
  const who = mine ? mine.name : (chosen?.label ?? '');
  const blocked = fx?.id === 'action' || fx?.id === 'card' ? BLOCKED.test(text) : false;
  const needsText = fx?.id === 'action' || fx?.id === 'card';
  const wrongPhoto = mine ? !mayUseFaces(mine) : false;

  const pickEffect = (e: Effect): void => {
    setEffect(e.id);
    setNote(null);
    run.reset();
    if (e.id === 'group' && !mine && chosen && !chosen.group) {
      setPhoto('home1946');
      setNote('Group comes alive needs a photo with several people, so the family photo was picked.');
    }
  };
  const make = (): void => {
    if (!fx) return;
    if (!ok) return setNote('Please say you are family, or have the right to use this photo.');
    if (wrongPhoto) return setNote('This photo may show someone who is alive. It is not used until the family says it is all right.');
    if (blocked)
      return setNote(
        'That is not allowed. Memory Fun does not make romantic, political, violent or mocking pictures or clips of real people.',
      );
    if (needsText && !text.trim()) return setNote(fx.id === 'card' ? 'Type the message for the card first.' : 'Describe the action first.');
    setNote(null);
    run.run();
  };
  const cols: readonly Column<Effect>[] = [
    {
      id: 'n',
      header: 'Effect',
      cell: (e) => (
        <span className={k.row}>
          <Icon name={e.icon} size={16} />
          <b>{e.name}</b>
          {e.id === fx?.id ? <Chip tone="teal">Chosen</Chip> : null}
        </span>
      ),
      sortValue: (e) => e.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'a', header: 'What it does', cell: (e) => e.about },
  ];

  return (
    <div className={k.stack}>
      <PageHeader
        title="Memory Fun"
        sub="Make an old photo live, talk, sing or dance. Labelled as AI, for the family only, and never added to the tree."
        actions={
          <Chip tone="amber" icon="sparkle">
            AI imagined · family only
          </Chip>
        }
      />
      <SampleStrip>
        The photos are public-domain examples of a made-up family. Nothing is made here until a picture engine is connected, and everything
        that would be made says “AI imagined”.
      </SampleStrip>
      <div className={m.layout}>
        <section className={k.panel} aria-labelledby="fun-photo">
          <h2 id="fun-photo">1. Pick a photo</h2>
          <Thumbs
            items={FUN_PHOTOS.map((p) => ({ id: p.id, label: p.label, src: PICTURES[p.id].src }))}
            value={mine ? '' : photo}
            onChange={(v) => {
              const f = FUN_PHOTOS.find((p) => p.id === v);
              if (f) setPhoto(f.id);
              setMine(null);
              run.reset();
            }}
            label="Pick a photo"
          />
        </section>
        <section className={k.panel} aria-labelledby="fun-fx">
          <h2 id="fun-fx">2. Choose an effect</h2>
          {fx ? (
            <>
              <Collection<Effect>
                id="memory-fun-effects"
                label="Effects"
                items={effects}
                defaultView="table"
                mirrorUrl={false}
                getKey={(e) => e.id}
                getLabel={(e) => e.name}
                columns={cols}
                onOpen={pickEffect}
                renderCard={(e) => (
                  <CollectionCard
                    title={e.name}
                    icon={e.icon}
                    facts={[e.about]}
                    badge={e.id === fx.id ? <Chip tone="teal">Chosen</Chip> : undefined}
                  />
                )}
                renderThumb={(e) => <CollectionThumb caption={e.name} icon={e.icon} />}
              />
              {fx.id === 'sing' ? (
                <label className={m.field} htmlFor="fun-song">
                  <span className={k.small}>Song</span>
                  <select id="fun-song" value={song} onChange={(e) => setSong(e.target.value)}>
                    {SONGS.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              {fx.id === 'dance' ? (
                <label className={m.field} htmlFor="fun-dance">
                  <span className={k.small}>Dance</span>
                  <select id="fun-dance" value={dance} onChange={(e) => setDance(e.target.value)}>
                    {DANCES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              {needsText ? (
                <label className={m.field} htmlFor="fun-text">
                  <span className={k.small}>{fx.id === 'card' ? 'Message on the card' : 'Describe the action'}</span>
                  <input
                    id="fun-text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={120}
                    placeholder={fx.id === 'card' ? 'Happy birthday, Nan' : 'raise a glass and laugh'}
                  />
                </label>
              ) : null}
              <Consent checked={ok} onChange={setOk}>
                I’m family, or have the right to use this photo
              </Consent>
              <Button icon="sparkle" onClick={make} state={run.state === 'working' ? 'loading' : 'idle'}>
                Make a preview
              </Button>
              {note ? (
                <p className={m.note} role="alert">
                  {note}
                </p>
              ) : null}
            </>
          ) : (
            <p>No effects are turned on for your role. You can still read the guardrails below.</p>
          )}
        </section>
      </div>
      {fx && run.state !== 'idle' ? (
        <section className={k.panel} aria-label="Preview">
          <ImaginedPreview
            state={run.state}
            src={src}
            alt={who}
            what={`${fx.name}: ${who}`}
            prompt={promptFor(fx.id, who, { song, dance, text: text.trim() })}
          />
        </section>
      ) : null}
      <section className={k.panel} aria-labelledby="fun-mine">
        <div className={k.between}>
          <h2 id="fun-mine">Your own photos</h2>
          <Chip tone="ok">Yours</Chip>
        </div>
        <p>
          Pick one of your own photos instead. A photo that may show someone who is alive is not used until the family says it is all right.
          {mine ? ` Chosen: ${mine.name} (${livingWord(mine)}).` : ''}
        </p>
        <YourPhotos
          id="memory-fun"
          picked={mine?.id ?? null}
          onPick={(f) => {
            setMine(f);
            run.reset();
          }}
        />
      </section>
      <Guardrails />
      <RootsNav current="memory-fun" pages={pages} />
    </div>
  );
}
