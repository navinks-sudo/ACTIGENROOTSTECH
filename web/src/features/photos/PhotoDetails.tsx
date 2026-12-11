import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { MAX_TAGS, photos } from '../../../../shared/contract/photos.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { FaceBoxes } from '../record/FaceBoxes.tsx';
import s from './Photos.module.css';

const LIBRARY = 1;
const SPLIT = 12;
const open = (l: string | undefined): boolean => l !== undefined && l !== 'Hidden';
const may = (l: string | undefined): boolean => l === 'Full' || l === 'Limited';

/** Everything a photo page shows under the picture: who is on it, the caption and tags, cutting an album page, and "this is a document". */
export function PhotoPanels({ file, studio = false }: { file: FileOut; studio?: boolean }): ReactNode {
  const level = useLevel();
  if (file.kind !== 'photo') return null;
  return (
    <>
      {open(level(SPLIT)) ? (
        <Link className={s.albumLink} to={studio ? `/studio/files/${file.id}/album` : `/app/albums/${file.id}`}>
          <Icon name="crop" size={18} />
          <span>
            <b>Is this an album page?</b> Cut it into separate photos.
          </span>
          <Icon name="chev" size={16} />
        </Link>
      ) : null}
      <FaceBoxes file={file} studio={studio} />
      <PhotoDetails file={file} />
    </>
  );
}

/** The caption and tags of one photo, typed by a person. Describing a photo by itself needs an engine, which is not connected. */
export function PhotoDetails({ file }: { file: FileOut }): ReactNode {
  const level = useLevel();
  const canEdit = may(level(LIBRARY));
  const q = useData(() => call(photos.info, {}, { id: file.id }), `photo-info-${file.id}`);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [word, setWord] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!q.data) return;
    setCaption(q.data.caption);
    setTags(q.data.tags);
  }, [q.data]);
  const changed = q.data ? caption !== q.data.caption || tags.join('\n') !== q.data.tags.join('\n') : false;

  const addTag = (): void => {
    const t = word.trim().replace(/[<>]/g, '');
    if (!t || tags.some((x) => x.toLowerCase() === t.toLowerCase()) || tags.length >= MAX_TAGS) return setWord('');
    setTags([...tags, t.slice(0, 40)]);
    setWord('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag();
    } else if (e.key === 'Backspace' && !word && tags.length) setTags(tags.slice(0, -1));
  };
  const save = async (): Promise<void> => {
    setState('loading');
    setProblem('');
    try {
      await call(photos.saveInfo, { caption, tags }, { id: file.id });
      setState('success');
      q.reload();
      window.setTimeout(() => setState('idle'), 1400);
    } catch (e) {
      setProblem(msg(e));
      setState('idle');
    }
  };
  const isDocument = async (): Promise<void> => {
    setProblem('');
    try {
      await call(photos.kind, { kind: 'paper' }, { id: file.id });
      // The page shows a document differently (pages, reading), so it is loaded again as one.
      window.location.reload();
    } catch (e) {
      setProblem(msg(e));
    }
  };

  return (
    <section className={s.details} aria-labelledby={`about-${file.id}`}>
      <h3 id={`about-${file.id}`} className={s.h3}>
        About this photo
      </h3>
      {q.status === 'error' ? (
        <p className={s.problem} role="alert">
          {q.error?.message ?? msg(null)}
        </p>
      ) : (
        <>
          <label className={s.field}>
            <span>Caption</span>
            {canEdit ? (
              <textarea
                value={caption}
                maxLength={500}
                rows={2}
                placeholder="Who, where, when. For example: Nora and Ned at Inch Strand, summer 1952"
                onChange={(e) => setCaption(e.target.value)}
              />
            ) : (
              <p className={s.read}>{caption || 'No caption yet.'}</p>
            )}
          </label>
          <div className={s.field}>
            <span id={`tags-${file.id}`}>Tags</span>
            <ul className={s.tags} aria-labelledby={`tags-${file.id}`}>
              {tags.map((t) => (
                <li key={t} className={s.tag}>
                  <Icon name="tag" size={14} />
                  {t}
                  {canEdit ? (
                    <button
                      type="button"
                      className={s.tagX}
                      onClick={() => setTags(tags.filter((x) => x !== t))}
                      aria-label={`Remove the tag ${t}`}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  ) : null}
                </li>
              ))}
              {canEdit && tags.length < MAX_TAGS ? (
                <li className={s.tagNew}>
                  <input
                    value={word}
                    maxLength={40}
                    placeholder={tags.length ? 'Add a tag' : 'Wedding, Inch, 1950s ...'}
                    aria-label="Add a tag, then press Enter"
                    onChange={(e) => setWord(e.target.value)}
                    onKeyDown={onKey}
                    onBlur={addTag}
                  />
                </li>
              ) : null}
              {!canEdit && !tags.length ? <li className={s.read}>No tags yet.</li> : null}
            </ul>
          </div>
          {canEdit ? (
            <div className={s.row}>
              <Button size="sm" state={state} disabled={!changed && state === 'idle'} onClick={() => void save()}>
                Save caption and tags
              </Button>
              {asking ? (
                <span className={s.ask} role="group" aria-label="Is this a document?">
                  <span>Treat it as a document? It is then read as pages, not looked at as a photo.</span>
                  <Button size="sm" variant="ghost" icon="file" onClick={() => void isDocument()}>
                    Yes, a document
                  </Button>
                  <Button size="sm" variant="quiet" onClick={() => setAsking(false)}>
                    No
                  </Button>
                </span>
              ) : (
                <Button size="sm" variant="quiet" icon="file" onClick={() => setAsking(true)}>
                  This is a document, not a photo
                </Button>
              )}
            </div>
          ) : null}
          {problem ? (
            <p className={s.problem} role="alert">
              {problem}
            </p>
          ) : null}
          <NotConnected title="Describing the photo by itself">
            A caption and tags written by AI need a picture engine, which is not connected. Yours are kept exactly as you type them.
          </NotConnected>
        </>
      )}
    </section>
  );
}
