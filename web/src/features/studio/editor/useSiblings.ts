import { library } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';
import { useResource } from '../hooks.ts';

/** The project name and where this file sits among the project's files. */
export function useSiblings(collectionId: string | null, fileId: string): { name: string; at: number; of: number } | null {
  const r = useResource(
    async () => {
      if (!collectionId) return null;
      const [files, cols] = await Promise.all([
        call(library.files, { collection: collectionId, limit: 200 }),
        call(library.collections, {}),
      ]);
      const name = cols.collections.find((c) => c.id === collectionId)?.name ?? 'Project';
      const at = files.files.findIndex((f) => f.id === fileId);
      return { name, at: at + 1, of: files.total };
    },
    `edit-sibs-${collectionId ?? 'none'}-${fileId}`,
  );
  return r.data;
}
