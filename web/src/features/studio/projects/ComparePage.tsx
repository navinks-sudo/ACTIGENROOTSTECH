import type { ReactNode } from 'react';
import { CompareView } from '../../engines/CompareView.tsx';
import { PROJECTS, useCrumb } from '../context.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import kit from '../kit/kit.module.css';
import type { StudioParams } from '../routes.ts';

/** The comparison between reading engines for one project. */
export function ComparePage({ params }: { params: StudioParams }): ReactNode {
  const id = params.id ?? '';
  useCrumb('Compare engines', [PROJECTS]);
  return (
    <div className={kit.page}>
      <PageHeader
        title="Compare engines"
        sub="What each engine read, field by field. Nothing is merged: you choose, and every choice is recorded."
      />
      <Panel title="Comparison">
        <CompareView collectionId={id} backHref={`/studio/projects/${id}`} />
      </Panel>
    </div>
  );
}
