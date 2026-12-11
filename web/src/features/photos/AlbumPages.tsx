import { useMemo, useState, type ReactNode } from 'react';
import { library } from '../../../../shared/contract/library.ts';
import { call, contentUrl } from '../../api.ts';
import { dayText } from '../../format.ts';
import { Link } from '../../router.tsx';
import { StateView, useData } from '../../ui.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { AlbumSplitter } from './AlbumSplitter.tsx';
import s from './Photos.module.css';

/** /app/albums/split: pick the album page to cut, from the photos of the space, laid out like a contact sheet. */
export function AlbumsPage(): ReactNode {
  const q = useData(() => call(library.files, { limit: 200, offset: 0, kind: 'photo' }), 'album-pick');
  const [text, setText] = useState('');
  const list = useMemo(() => {
    const w = text.trim().toLowerCase();
    return (q.data?.files ?? []).filter((f) => !w || f.name.toLowerCase().includes(w));
  }, [q.data, text]);
  return (
    <div className={s.stack}>
      <PageHeader
        title="Album pages"
        sub="Scanned a whole album page? Pick it here and draw a rectangle around each photo. Each one becomes a photo of its own; the page is kept as it is."
        actions={
          <Link to="/app/add" className="btn btn--primary">
            <Icon name="upload" size={16} /> Add an album page
          </Link>
        }
      />
      <StateView q={q} rows={4}>
        {() =>
          q.data?.files.length ? (
            <>
              <SearchBox label="Search your photos" placeholder="Search by name" value={text} onChange={setText} />
              <ul className={s.sheet} aria-label="Your photos">
                {list.map((f, n) => (
                  <li key={f.id} style={cssVars({ '--i': Math.min(n, 24) })}>
                    <Link to={`/app/albums/${f.id}`} className={s.frameLink}>
                      <img src={contentUrl(f.id)} alt="" loading="lazy" className={s.sheetImg} />
                      <span className={s.sheetCap}>
                        <b>{f.name}</b>
                        <span>{dayText(f.created)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {!list.length ? <p className={s.hint}>Nothing matches. Clear the search to see every photo.</p> : null}
            </>
          ) : (
            <div className={s.empty}>
              <Icon name="image" size={28} />
              <p>
                <b>No photos yet.</b> Scan or photograph a whole album page, add it, then come back here to cut it into photos.
              </p>
              <Link to="/app/add" className="btn btn--primary">
                Add an album page
              </Link>
            </div>
          )
        }
      </StateView>
    </div>
  );
}

/** /app/albums/:id: one album page, cut by hand into photos. */
export function AlbumPage({ id }: { id: string }): ReactNode {
  const q = useData(() => call(library.file, {}, { id }), `album-file-${id}`);
  return (
    <div className={s.stack}>
      <StateView q={q} rows={6}>
        {(d) => (
          <>
            <PageHeader
              title={d.file.name}
              sub="Cut this album page into photos."
              actions={
                <>
                  <Link to="/app/albums/split" className="btn btn--quiet">
                    Other pages
                  </Link>
                  <Link to={`/app/files/${d.file.id}`} className="btn btn--quiet">
                    Open the page
                  </Link>
                </>
              }
            />
            {d.file.kind === 'photo' ? (
              <AlbumSplitter file={d.file} studio={false} />
            ) : (
              <p className={s.hint}>This file is not a picture, so it cannot be cut into photos.</p>
            )}
          </>
        )}
      </StateView>
    </div>
  );
}
