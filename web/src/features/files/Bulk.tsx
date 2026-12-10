import { useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import type { Level } from '../../../../shared/schema.ts';
import { people } from '../../../../shared/contract/people.ts';
import { person } from '../../../../shared/contract/person.ts';
import { call, contentUrl } from '../../api.ts';
import { Link, navigate } from '../../router.tsx';
import { msg } from '../../ui.tsx';
import { Button, IconButton, type ButtonState } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { dateText, sizeText } from './areas.ts';
import { storyNote } from './story.ts';
import s from './Bulk.module.css';

const ICON: Record<FileOut['kind'], IconName> = { paper: 'file', text: 'file', photo: 'image', tape: 'mic', film: 'video' };
const KIND: Record<FileOut['kind'], string> = { paper: 'Paper', text: 'Paper', photo: 'Photo', tape: 'Recording', film: 'Film' };
const DIARY = 146;
const MAX_IDS = 200;

/** Saves text the person chose to export, through the browser, as a file. */
function save(filename: string, text: string): void {
  const href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

/** What can be done with the ticked records: look in only these when asking, put them in the research diary as the start of a story, or save the list as a spreadsheet. */
/** `level` comes from the page (loaded once, so the buttons do not pop in after the bar). */
export function BulkBar({
  chosen,
  level,
  onClear,
}: {
  chosen: readonly FileOut[];
  level: (n: number) => Level | undefined;
  onClear: () => void;
}): ReactNode {
  const [story, setStory] = useState<ButtonState>('idle');
  const [list, setList] = useState<ButtonState>('idle');
  const [said, setSaid] = useState<ReactNode>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const ask = (level(96) ?? 'Hidden') !== 'Hidden';
  const write = level(DIARY) === 'Full' || level(DIARY) === 'Limited';
  const exp = level(151) === 'Full' || level(151) === 'Request approval';
  const ids = chosen.slice(0, MAX_IDS).map((f) => f.id);
  const n = chosen.length;
  const addStory = async (): Promise<void> => {
    setFailed(null);
    setStory('loading');
    try {
      await call(people.addItem, { title: `Records for a story (${n})`, body: storyNote(chosen.map((f) => f.name)) }, { n: DIARY });
      setStory('success');
      setSaid(
        <>
          Added to your research diary as one note. No story is written for you: <Link to="/app/research">open the diary</Link> to go on.
        </>,
      );
    } catch (e) {
      setFailed(msg(e));
      setStory('idle');
    }
  };
  const exportList = async (): Promise<void> => {
    setFailed(null);
    setList('loading');
    try {
      const r = await call(person.exportList, { ids });
      if ('text' in r) {
        save(r.filename, r.text);
        setList('success');
        setSaid(
          r.leftOut > 0
            ? `Saved a list of ${r.count}. ${r.leftOut} left out, because they may show someone who is alive. The records themselves are unchanged.`
            : `Saved a list of ${r.count}. The records themselves are unchanged.`,
        );
      } else {
        setList('idle');
        setSaid('Asked the Owner. Nothing is saved until they say yes.');
      }
    } catch (e) {
      setFailed(msg(e));
      setList('idle');
    }
  };
  return (
    <section className={s.bulk} aria-label="Chosen records">
      <strong>
        {n} chosen{n > MAX_IDS ? ` (the first ${MAX_IDS} are used)` : ''}
      </strong>
      {ask ? (
        <Button size="sm" variant="ghost" icon="search" onClick={() => navigate(`/app/ask?in=${ids.join(',')}`)}>
          Ask about these
        </Button>
      ) : null}
      {write ? (
        <Button size="sm" variant="ghost" icon="plus" state={story} disabled={story === 'success'} onClick={() => void addStory()}>
          Add to story
        </Button>
      ) : null}
      {exp ? (
        <Button size="sm" variant="ghost" icon="download" state={list} onClick={() => void exportList()}>
          Export a list
        </Button>
      ) : null}
      <Button size="sm" variant="quiet" icon="x" onClick={onClear}>
        Clear
      </Button>
      {said ? (
        <p className={s.note} role="status">
          {said}
        </p>
      ) : null}
      {failed ? (
        <p className={s.note} role="alert">
          {failed}
        </p>
      ) : null}
    </section>
  );
}

/** The side preview of one record: its picture, the facts and a way to open it. */
export function Preview({ file, onClose }: { file: FileOut; onClose: () => void }): ReactNode {
  const image = file.mime.startsWith('image/');
  return (
    <aside
      className={s.preview}
      aria-label={`Preview of ${file.name}`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className={s.previewHead}>
        <h2>{file.name}</h2>
        <IconButton icon="x" label="Close the preview" variant="quiet" size="sm" onClick={onClose} />
      </div>
      <div className={s.pic}>
        {image ? (
          <img src={contentUrl(file.id)} alt="" loading="lazy" decoding="async" />
        ) : (
          <Icon name={ICON[file.kind]} size={40} strokeWidth={1.4} />
        )}
      </div>
      <dl className={s.facts}>
        <dt>Kind</dt>
        <dd>{KIND[file.kind]}</dd>
        <dt>Added</dt>
        <dd>{dateText(file.created)}</dd>
        <dt>Size</dt>
        <dd>{sizeText(file.size)}</dd>
        {file.pages > 0 ? (
          <>
            <dt>Pages</dt>
            <dd>{file.pages}</dd>
          </>
        ) : null}
        {file.note ? (
          <>
            <dt>Note</dt>
            <dd>{file.note}</dd>
          </>
        ) : null}
      </dl>
      <div className={s.row}>
        {file.living === 'yes' || file.living === 'unsure' ? (
          <Chip tone="amber">{file.living === 'yes' ? 'Alive' : 'Maybe alive'}</Chip>
        ) : null}
        {file.sample ? <Chip>Sample</Chip> : null}
      </div>
      <div className={s.row}>
        <Link to={`/app/files/${file.id}`} className="btn btn--primary">
          Open
        </Link>
      </div>
    </aside>
  );
}

export const Split = ({ peek, children }: { peek: boolean; children: ReactNode }): ReactNode => (
  <div className={s.split} data-peek={peek || undefined}>
    {children}
  </div>
);
export const Main = ({ children }: { children: ReactNode }): ReactNode => <div className={s.main}>{children}</div>;
