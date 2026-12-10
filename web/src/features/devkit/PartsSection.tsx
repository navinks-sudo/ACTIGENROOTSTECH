import { useRef, useState, type ReactNode } from 'react';
import { EqWave, FrameScrub, MarkLine, usePointerFraction } from '../../motion/index.ts';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { SearchBox } from '../../ui/SearchBox.tsx';
import { Demo, Section } from './Demo.tsx';
import styles from './DevKit.module.css';
import { FRAMES, PEAKS } from './sampleData.ts';

const MARKS = [
  { id: 'a', pct: 6, tag: '1851' },
  { id: 'b', pct: 34, tag: '1907', uncertain: true },
  { id: 'c', pct: 62, tag: '1946' },
  { id: 'd', pct: 94, tag: '1996' },
] as const;

/** One card the pointer crosses: the film window, the wave and the date line all answer it. */
function HoverCard(): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const at = usePointerFraction(ref, 100);
  const near = usePointerFraction(ref, MARKS.length);
  return (
    <div ref={ref} data-icon-scope="" className={styles.pad} tabIndex={0} aria-label="Hover card">
      <FrameScrub frames={FRAMES.slice(0, 3)} at={at === null ? null : at / 100} />
      <EqWave peaks={PEAKS.slice(0, 24)} label="Sample tape, 24 slices" />
      <MarkLine marks={MARKS} active={near} label="Sample dates: 1851, 1907 (about), 1946, 1996" />
    </div>
  );
}

/** The parts the Home screen and the list screens use that are not buttons, charts or lists. */
export function PartsSection(): ReactNode {
  const [text, setText] = useState('');
  return (
    <Section id="parts" title="Home parts and page tops">
      <Demo
        title="Film window, tape wave, date line"
        note="Move the pointer across the card, or Tab to it. The film window flips through three pictures, the wave bounces, the date marker snaps to the nearest dot."
      >
        <HoverCard />
      </Demo>
      <Demo
        title="Page header and search box"
        note="The top of every list screen: one h1, a line under it, actions on the right. The search box filters as you type."
        replay={false}
      >
        <PageHeader
          title="Sample list"
          sub="12 things, every one keeps its original"
          actions={<SearchBox label="Search the sample list" placeholder="Search by name" value={text} onChange={setText} />}
        />
        <p role="status" className={styles.note}>
          {text ? `Searching for "${text}"` : 'Nothing typed yet'}
        </p>
      </Demo>
    </Section>
  );
}
