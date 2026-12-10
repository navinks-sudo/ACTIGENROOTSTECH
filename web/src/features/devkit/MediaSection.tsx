import { useState, type ReactNode } from 'react';
import { BeforeAfterWipe } from '../../motion/BeforeAfterWipe.tsx';
import { FilmScrub } from '../../motion/FilmScrub.tsx';
import { TimelineScrub } from '../../motion/TimelineScrub.tsx';
import { TreeDraw } from '../../motion/TreeDraw.tsx';
import { Waveform } from '../../motion/Waveform.tsx';
import { Demo, Section } from './Demo.tsx';
import styles from './DevKit.module.css';
import { EVENTS, FRAMES, PEAKS, TREE_LINKS, TREE_NODES } from './sampleData.ts';

export function MediaSection(): ReactNode {
  const [at, setAt] = useState(0.3);
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Section id="media" title="Pictures, sound, films, tree and time">
      <Demo title="Before and after" note="Drag the divider or use the arrow keys. Sample public-domain photo.">
        <div className={styles.narrow}>
          <BeforeAfterWipe
            before="/landing/lady_dust.webp"
            after="/landing/lady_fixed.webp"
            alt="Sample photo of a woman, before and after repair"
            beforeLabel="Original"
            afterLabel="Repaired"
          />
        </div>
      </Demo>
      <Demo title="Waveform" note="Click, drag or use arrow keys. Sample sound shape.">
        <Waveform peaks={PEAKS} label="Sample tape" progress={at} durationSec={185} onSeek={setAt} />
        <Waveform peaks={PEAKS} label="Sample tape (not seekable)" />
        <Waveform peaks={[]} label="No sound" />
      </Demo>
      <Demo title="Film scrub" note="Move across the picture to look through the film. Sample frames.">
        <div className={styles.narrow}>
          <FilmScrub frames={FRAMES} label="Sample film" durationSec={95} />
        </div>
        <FilmScrub frames={[]} label="No film" />
      </Demo>
      <Demo title="Timeline" note="Scrub with the pointer. Each event is a button.">
        <TimelineScrub events={EVENTS} label="Sample life events" onSelect={setPicked} />
        <p className={styles.note} role="status">
          {picked ? `Opened: ${picked}` : 'Nothing opened.'}
        </p>
        <TimelineScrub events={[]} label="No events" />
      </Demo>
      <Demo
        title="Family tree"
        note="Branches draw, people pop in. Hover or Tab to a person to light their branches. Sample (made-up) family."
      >
        <TreeDraw nodes={TREE_NODES} links={TREE_LINKS} label="Sample family tree" />
        <TreeDraw nodes={[]} links={[]} label="Empty tree" />
      </Demo>
    </Section>
  );
}
