import type { ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { contentUrl } from '../../api.ts';
import { Link } from '../../router.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { firstName, linkedFiles, recordingsOf } from './model.ts';
import type { Part } from './types.ts';
import s from './Person.module.css';

/** "Hear <name> talk": the recordings linked to this person, played from the real files. With none, it says what is missing. Nothing is spoken for them. */
export function Hear({ data }: Pick<Part, 'data'>): ReactNode {
  const { detail, files } = data;
  const name = firstName(detail.person.name);
  const tapes = recordingsOf(linkedFiles(detail.files, files));
  return (
    <section className={s.card} id="hear" aria-labelledby="hear-title" tabIndex={-1}>
      <div className={s.cardHead}>
        <h2 id="hear-title">Hear {name} talk</h2>
        {tapes.length ? <Chip tone="ok">Real recording</Chip> : null}
      </div>
      {tapes.length ? (
        <div className={s.hear}>
          {tapes.map((t) => (
            <RecordingPlayer
              key={t.id}
              file={t}
              said={detail.events.filter((e) => e.fileId === t.id).map((e) => `${e.year}: ${e.title}`)}
            />
          ))}
        </div>
      ) : (
        <NotConnected title={`Hear ${name} talk: not connected`}>
          {files === null
            ? 'Your kind of access cannot list recordings, so none can be played here.'
            : `No recording is linked to ${name}'s page yet. Add an event and choose a recording as where it came from, and it plays here. A voice made from a photo or a letter is not connected: it needs a voice engine, and nothing is made up.`}
        </NotConnected>
      )}
    </section>
  );
}

function RecordingPlayer({ file, said }: { file: FileOut; said: readonly string[] }): ReactNode {
  return (
    <div className={s.player}>
      <div className={s.row}>
        <Link to={`/app/files/${file.id}`} className={s.chipLink}>
          <span>{file.name}</span>
        </Link>
        {file.sample ? <Chip>Sample</Chip> : null}
      </div>
      <audio controls preload="none" src={contentUrl(file.id)} aria-label={`Play ${file.name}`} />
      {said.length ? <p className={s.muted}>Linked from: {said.join('; ')}</p> : null}
    </div>
  );
}
