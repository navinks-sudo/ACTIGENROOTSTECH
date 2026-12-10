import type { ReactNode } from 'react';
import { Reveal } from '../../../motion/index.ts';
import type { Block } from '../types.ts';
import { BeforeAfterView } from './BeforeAfterView.tsx';
import { ChecklistView } from './ChecklistView.tsx';
import { ConflictView } from './ConflictView.tsx';
import { FacesView } from './FacesView.tsx';
import { MapView } from './MapView.tsx';
import { ReportView } from './ReportView.tsx';
import { ScenesView } from './ScenesView.tsx';
import { SideBySideView } from './SideBySideView.tsx';
import { SoundView } from './SoundView.tsx';
import { SuggestionsView } from './SuggestionsView.tsx';
import { TableView } from './TableView.tsx';
import { TextView } from './TextView.tsx';
import { TimelineView } from './TimelineView.tsx';
import { TranscriptView } from './TranscriptView.tsx';
import { TreeView } from './TreeView.tsx';
import styles from '../Sample.module.css';

function inner(b: Block): ReactNode {
  switch (b.kind) {
    case 'text':
      return <TextView b={b} />;
    case 'table':
      return <TableView b={b} />;
    case 'beforeAfter':
      return <BeforeAfterView b={b} />;
    case 'timeline':
      return <TimelineView b={b} />;
    case 'tree':
      return <TreeView b={b} />;
    case 'suggestions':
      return <SuggestionsView b={b} />;
    case 'transcript':
      return <TranscriptView b={b} />;
    case 'map':
      return <MapView b={b} />;
    case 'faces':
      return <FacesView b={b} />;
    case 'conflict':
      return <ConflictView b={b} />;
    case 'report':
      return <ReportView b={b} />;
    case 'sound':
      return <SoundView b={b} />;
    case 'scenes':
      return <ScenesView b={b} />;
    case 'checklist':
      return <ChecklistView b={b} />;
    case 'sideBySide':
      return <SideBySideView b={b} />;
    default:
      return assertNever(b);
  }
}
function assertNever(x: never): never {
  throw new Error(`Unknown block ${JSON.stringify(x)}`);
}

/** One block of a result: its heading, then its content, easing in as it scrolls into view. */
export function BlockView({ block, index }: { block: Block; index: number }): ReactNode {
  return (
    <Reveal className={styles.block} delay={index * 60}>
      {'heading' in block && block.heading ? <h3 className={styles.h}>{block.heading}</h3> : null}
      {inner(block)}
    </Reveal>
  );
}
