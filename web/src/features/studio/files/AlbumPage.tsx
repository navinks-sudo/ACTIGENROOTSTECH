import type { ReactNode } from 'react';
import { library } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { AlbumSplitter } from '../../photos/AlbumSplitter.tsx';
import { useFileCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Status } from '../kit/Status.tsx';
import type { StudioParams } from '../routes.ts';
import kit from '../kit/kit.module.css';

/** /studio/files/:id/album: an album page cut into photos, with the pixel box of each rectangle and who cut each photo (split adjustment). */
export function AlbumPage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  const q = useResource(() => call(library.file, {}, { id }), `studio-album-${id}`);
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(d) => <Body file={d.file} />}
      </Status>
    </div>
  );
}
function Body({ file }: { file: Parameters<typeof AlbumSplitter>[0]['file'] }): ReactNode {
  useFileCrumb(file);
  return (
    <>
      <PageHeader
        title={`Album page: ${file.name}`}
        sub="Each rectangle becomes a photo of its own. Made by: drawn by hand (no engine). The page is never changed."
        actions={
          <Link className={kit.link} to={`/studio/files/${file.id}/read`}>
            Back to the file
          </Link>
        }
      />
      {file.kind === 'photo' ? <AlbumSplitter file={file} studio /> : <p className={kit.mutInline}>This file is not a picture.</p>}
    </>
  );
}
