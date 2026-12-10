import type { ReactNode } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import { longDate, splitLines } from '../../../../shared/recordText.ts';
import { call, contentUrl } from '../../api.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { StateView, useData } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Closed } from './parts.tsx';
import s from './Capture.module.css';

/** Headstone read (S4-18 on a computer, S4-21 on a phone): the photo of one stone and what is really known about it. Nothing has been read from the stone, and the page says so. */
export function HeadstoneResultPage({ id }: { id: string }): ReactNode {
  const level = useLevel();
  const q = useData(() => call(library.file, {}, { id }), `stone-${id}`);
  const lv = level(3);
  if (lv === undefined) return <PageHeader title="Headstone" sub="Opening" />;
  if (lv === 'Hidden') return <Closed title="Headstone read" tool={3} />;
  return <StateView q={q}>{(d) => <Result file={d.file} typed={d.pages.length} />}</StateView>;
}

function Result({ file, typed }: { file: FileOut; typed: number }): ReactNode {
  const isPhoto = file.mime.startsWith('image/');
  const note = splitLines(file.note);
  return (
    <div className={s.page}>
      <PageHeader
        title="Headstone read"
        sub={file.name.replace(/\.[a-z0-9]{2,5}$/i, '')}
        actions={
          <Link to="/app/headstone" className="btn btn--ghost">
            Photograph another stone
          </Link>
        }
      />
      <div className={s.cols}>
        <figure className={s.stone}>
          {isPhoto ? (
            <img src={contentUrl(file.id)} alt={`The photo ${file.name}`} />
          ) : (
            <p>This file is not a picture, so it cannot be shown here.</p>
          )}
        </figure>
        <div className={s.stack}>
          <div className={s.row}>
            <Chip tone="amber">Not read yet</Chip>
            <Chip tone="ok" icon="check">
              Original kept
            </Chip>
          </div>
          <section className={s.panel} aria-labelledby="stone-facts">
            <h2 id="stone-facts">What is known</h2>
            <dl className={s.facts}>
              <div>
                <dt>Added</dt>
                <dd>{longDate(file.created)}</dd>
              </div>
              <div>
                <dt>Words typed</dt>
                <dd>{typed > 0 ? 'Yes, on the photo’s page' : 'None yet'}</dd>
              </div>
              {note.length > 0 ? (
                <div>
                  <dt>Note</dt>
                  <dd>{note.map((l) => l.text).join(' ')}</dd>
                </div>
              ) : null}
            </dl>
          </section>
          <NotConnected title="Reading the stone: not connected">
            No reading engine is switched on, so the name, dates and family on the stone have not been read, and nothing is guessed. The
            worn letters cannot be checked until something has read them.
          </NotConnected>
          <section className={s.panel} aria-labelledby="stone-next">
            <h2 id="stone-next">What you can do now</h2>
            <p>Type what the stone says yourself. It is saved next to the photo, and a second person can check it.</p>
            <div className={s.row}>
              <Link to={`/app/files/${file.id}`} className="btn btn--primary">
                Type what it says
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
