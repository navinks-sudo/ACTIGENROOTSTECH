import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { FileOut } from '../../../../shared/contract/library.ts';
import { photos, type AlbumPhoto } from '../../../../shared/contract/photos.ts';
import { call, contentUrl, upload } from '../../api.ts';
import { dayText } from '../../format.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { boxBetween, cropOf, fitBox, overlapShare, readingOrder, toPixels, type Box } from './geometry.ts';
import s from './Photos.module.css';

const SPLIT = 12;
const MIN = 0.04;
interface Draft extends Box {
  key: number;
}
type Drag =
  { kind: 'new'; from: { x: number; y: number } } | { kind: 'move' | 'size'; key: number; from: { x: number; y: number }; start: Box };

const place = (b: Box): ReturnType<typeof cssVars> =>
  cssVars({ '--x': `${b.x * 100}%`, '--y': `${b.y * 100}%`, '--w': `${b.w * 100}%`, '--h': `${b.h * 100}%` });
/** A print of one box of the page: the box fills a frame of the same shape (before it is saved, this is the preview). */
const printStyle = (b: Box, natural: { w: number; h: number } | null, fileId: string): ReturnType<typeof cssVars> => {
  const crop = cropOf(b);
  const ratio = natural ? (b.w * natural.w) / (b.h * natural.h) : b.w / b.h;
  return cssVars({ '--pic': `url("${contentUrl(fileId)}")`, '--size': crop.size, '--pos': crop.position, '--ratio': ratio.toFixed(4) });
};
const pixelText = (b: Box, n: { w: number; h: number } | null): string => {
  if (!n) return '';
  const p = toPixels(b, n.w, n.h);
  return `${p.sx}, ${p.sy}, ${p.sx + p.sw}, ${p.sy + p.sh} px`;
};

/** Cuts the box out of the loaded page picture into a JPEG file. Runs in this browser; the page itself is never changed. */
async function cutFile(img: HTMLImageElement, b: Box, name: string): Promise<File> {
  const p = toPixels(b, img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = p.sw;
  canvas.height = p.sh;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('This browser cannot cut pictures.');
  g.drawImage(img, p.sx, p.sy, p.sw, p.sh, 0, 0, p.sw, p.sh);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
  if (!blob) throw new Error('This browser could not make the photo.');
  return new File([blob], name, { type: 'image/jpeg' });
}

/**
 * Feature 12, album page splitter ("simple rectangles"): the person draws a rectangle around each photo on the page, moves and resizes it, and
 * each one becomes a photo of its own. The prints on the right are live previews until they are saved. Finding the photos by itself needs an
 * engine, which is not connected. `studio` adds the pixel box of each rectangle and who cut each photo, when.
 */
export function AlbumSplitter({ file, studio }: { file: FileOut; studio: boolean }): ReactNode {
  const level = useLevel();
  const l = level(SPLIT);
  const canCut = l === 'Full' || l === 'Limited';
  const album = useData(() => call(photos.album, {}, { id: file.id }), `album-${file.id}`);
  const img = useRef<HTMLImageElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const next = useRef(1);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const saved = album.data?.photos ?? [];
  const room = (album.data?.max ?? 40) - saved.length;
  const ordered = useMemo(() => readingOrder(drafts), [drafts]);
  const numberOf = (key: number): number => ordered.findIndex((d) => d.key === key) + 1;
  const twice = useMemo(() => {
    for (const [i, a] of ordered.entries())
      for (const [j, b] of ordered.slice(i + 1).entries()) if (overlapShare(a, b) > 0.5) return [i + 1, i + j + 2];
    return null;
  }, [ordered]);

  const at = (e: PointerEvent<HTMLDivElement>): { x: number; y: number } => {
    const r = e.currentTarget.getBoundingClientRect();
    const c = (v: number): number => Math.min(1, Math.max(0, v));
    return { x: c((e.clientX - r.left) / r.width), y: c((e.clientY - r.top) / r.height) };
  };
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (!canCut || busy || e.button !== 0) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    const el = target?.closest<HTMLElement>('[data-key]');
    const key = el ? Number(el.dataset.key) : null;
    const d = drafts.find((x) => x.key === key);
    e.currentTarget.setPointerCapture(e.pointerId);
    setProblem('');
    if (d) {
      setPicked(d.key);
      drag.current = { kind: target?.dataset.handle ? 'size' : 'move', key: d.key, from: at(e), start: d };
      return;
    }
    if (drafts.length >= room) {
      setProblem(`This page can hold ${album.data?.max ?? 40} photos. Save or remove some first.`);
      return;
    }
    const k = next.current++;
    const p = at(e);
    drag.current = { kind: 'new', from: p };
    setDrafts((all) => [...all, { key: k, x: p.x, y: p.y, w: 0, h: 0 }]);
    setPicked(k);
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const g = drag.current;
    if (!g) return;
    const p = at(e);
    setDrafts((all) =>
      all.map((d) => {
        if (g.kind === 'new') return d.key === picked ? { ...d, ...boxBetween(g.from, p) } : d;
        if (d.key !== g.key) return d;
        const dx = p.x - g.from.x;
        const dy = p.y - g.from.y;
        return {
          ...d,
          ...fitBox(
            g.kind === 'move' ? { ...g.start, x: g.start.x + dx, y: g.start.y + dy } : { ...g.start, w: g.start.w + dx, h: g.start.h + dy },
            MIN,
          ),
        };
      }),
    );
  };
  const up = (): void => {
    const g = drag.current;
    drag.current = null;
    // A click with no drag leaves no rectangle.
    if (g?.kind === 'new')
      setDrafts((all) =>
        all.filter((d) => d.key !== picked || (d.w >= MIN && d.h >= MIN)).map((d) => (d.key === picked ? { ...d, ...fitBox(d, MIN) } : d)),
      );
  };
  const keys = (e: KeyboardEvent<HTMLDivElement>, key: number): void => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      setDrafts((all) => all.filter((d) => d.key !== key));
      setPicked(null);
      return;
    }
    const step = e.altKey ? 0.002 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const [dx = 0, dy = 0] = d;
    setDrafts((all) =>
      all.map((b) =>
        b.key === key ? { ...b, ...fitBox(e.shiftKey ? { ...b, w: b.w + dx, h: b.h + dy } : { ...b, x: b.x + dx, y: b.y + dy }, MIN) } : b,
      ),
    );
  };
  const addByKeyboard = (): void => {
    const k = next.current++;
    setDrafts((all) => [...all, { key: k, x: 0.3, y: 0.3, w: 0.4, h: 0.3 }]);
    setPicked(k);
  };

  const save = async (): Promise<void> => {
    const page = img.current;
    if (!page || !ordered.length) return;
    setBusy(true);
    setProblem('');
    const base = file.name.replace(/\.[^.]+$/, '');
    // The cut-out photo gets the page's living rule on the server; it is sent as one this person may open, so it can be added to the page.
    const living = file.living === 'opened' ? 'no' : file.living;
    for (const d of ordered) {
      try {
        const piece = await cutFile(page, d, `${base}, photo ${saved.length + numberOf(d.key)}.jpg`);
        const made = await upload(
          SPLIT,
          piece,
          { living, ...(file.collectionId ? { collection: file.collectionId } : {}) },
          () => undefined,
        );
        await call(photos.cut, { photoFileId: made.id, x: d.x, y: d.y, w: d.w, h: d.h }, { id: file.id });
        setDrafts((all) => all.filter((x) => x.key !== d.key));
      } catch (e) {
        setProblem(msg(e));
        break;
      }
    }
    setPicked(null);
    setBusy(false);
    album.reload();
  };
  const takeBack = async (p: AlbumPhoto): Promise<void> => {
    setProblem('');
    try {
      await call(photos.uncut, {}, { id: p.id });
      album.reload();
    } catch (e) {
      setProblem(msg(e));
    }
  };

  return (
    <div className={s.splitter}>
      <section className={s.table} aria-labelledby={`page-${file.id}`}>
        <h2 id={`page-${file.id}`} className={s.h2}>
          The page
        </h2>
        <p className={s.hint}>
          {canCut
            ? 'Drag a rectangle around each photo, or press Add a rectangle and use the arrow keys. Drag a rectangle to move it, or its corner to resize it. Nothing changes the page itself.'
            : 'Your role can look at the photos cut from this page, not cut new ones.'}
        </p>
        {canCut ? (
          <div className={s.row}>
            <Button variant="quiet" size="sm" icon="plus" onClick={addByKeyboard} disabled={busy || drafts.length >= room}>
              Add a rectangle
            </Button>
            {drafts.length ? (
              <Button variant="quiet" size="sm" icon="undo" onClick={() => setDrafts([])} disabled={busy}>
                Clear the new rectangles
              </Button>
            ) : null}
          </div>
        ) : null}
        <div
          className={s.mat}
          data-draw={canCut && !busy ? '' : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <img
            ref={img}
            className={s.page}
            src={contentUrl(file.id)}
            alt={file.name}
            draggable={false}
            onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          />
          {readingOrder(saved).map((p, n) => (
            <span key={p.id} className={cx(s.rect, s.rectSaved)} style={place(p)} aria-hidden="true">
              <span className={s.num}>{n + 1}</span>
            </span>
          ))}
          {drafts.map((d) => (
            <div
              key={d.key}
              data-key={d.key}
              className={cx(s.rect, s.rectDraft)}
              data-on={picked === d.key || undefined}
              style={place(d)}
              tabIndex={canCut ? 0 : -1}
              role="img"
              aria-label={`New photo ${numberOf(d.key)}. Arrow keys move it, Shift and an arrow key change its size, Delete removes it.`}
              onFocus={() => setPicked(d.key)}
              onKeyDown={(e) => keys(e, d.key)}
            >
              <span className={s.corner} data-c="tl" />
              <span className={s.corner} data-c="tr" />
              <span className={s.corner} data-c="bl" />
              <span className={s.corner} data-c="br" />
              <span className={cx(s.num, s.numDraft)}>{numberOf(d.key)}</span>
              {canCut ? <span className={s.handle} data-handle="1" aria-hidden="true" /> : null}
            </div>
          ))}
        </div>
        <NotConnected title="Finding the photos by itself">
          Spotting where each photo sits on the page needs a picture engine, which is not connected. You draw the rectangles; that always
          works.
        </NotConnected>
      </section>

      <section className={s.prints} aria-labelledby={`prints-${file.id}`}>
        <h2 id={`prints-${file.id}`} className={s.h2}>
          {drafts.length ? `${drafts.length} new ${drafts.length === 1 ? 'photo' : 'photos'}` : 'Photos from this page'}
        </h2>
        {twice ? (
          <p className={s.warn} role="note">
            <Icon name="alert" size={16} /> Photos {twice[0]} and {twice[1]} cover the same part of the page. Is one drawn twice?
          </p>
        ) : null}
        {ordered.length ? (
          <ol className={s.strip} aria-label="New photos, not saved yet">
            {ordered.map((d, n) => (
              <li key={d.key} className={s.print} data-on={picked === d.key || undefined} style={cssVars({ '--i': n })}>
                <span
                  className={s.printPic}
                  style={printStyle(d, natural, file.id)}
                  role="img"
                  aria-label={`Preview of new photo ${n + 1}`}
                />
                <span className={s.printCap}>
                  New photo {n + 1}
                  {studio ? <span className={s.mono}>{pixelText(d, natural)}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        {drafts.length ? (
          <Button icon="crop" state={busy ? 'loading' : 'idle'} onClick={() => void save()} disabled={!natural}>
            {`Make ${drafts.length} ${drafts.length === 1 ? 'photo' : 'photos'}`}
          </Button>
        ) : null}
        {problem ? (
          <p className={s.problem} role="alert">
            {problem}
          </p>
        ) : null}
        {album.status === 'error' ? (
          <p className={s.problem} role="alert">
            {album.error?.message ?? msg(null)}
          </p>
        ) : saved.length ? (
          <ol className={s.strip} aria-label="Photos cut from this page">
            {readingOrder(saved).map((p, n) => (
              <li key={p.id} className={cx(s.print, s.printSaved)} style={cssVars({ '--i': n })}>
                <Link to={studio ? `/studio/files/${p.fileId}/read` : `/app/files/${p.fileId}`} className={s.printLink}>
                  <img className={s.printImg} src={contentUrl(p.fileId)} alt="" loading="lazy" />
                  <span className={s.printCap}>
                    <b>{p.name}</b>
                    {studio ? (
                      <span className={s.mono}>
                        {pixelText(p, natural)} · cut by {p.by}, {dayText(p.at)}
                      </span>
                    ) : null}
                  </span>
                </Link>
                {canCut ? (
                  <Button
                    variant="quiet"
                    size="sm"
                    icon="undo"
                    onClick={() => void takeBack(p)}
                    aria-label={`Take ${p.name} back off the page`}
                  >
                    Take back
                  </Button>
                ) : null}
              </li>
            ))}
          </ol>
        ) : album.status === 'ready' && !drafts.length ? (
          <div className={s.empty}>
            <Icon name="crop" size={28} />
            <p>
              <b>No photos cut from this page yet.</b> Draw a rectangle around the first photo on the page. Each one becomes a photo you can
              name, date and share.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
