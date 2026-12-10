import type { ReactNode } from 'react';
import { CompareView } from '../engines/index.ts';
import { Page } from './components/Page.tsx';

/** Compare engines for one collection: the page around the shared comparison view. */
export function ComparePage({ id }: { id: string }): ReactNode {
  return (
    <Page
      title="Compare engines"
      sub="The same pages read by more than one engine, side by side, field by field."
      crumbs={[
        { label: 'Collections', to: '/studio/collections' },
        { label: 'Collection', to: `/studio/collections/${id}` },
        { label: 'Compare engines' },
      ]}
    >
      <CompareView collectionId={id} backHref={`/studio/collections/${id}`} />
    </Page>
  );
}
