import { useState, type ReactNode } from 'react';
import { Belt } from '../../motion/Belt.tsx';
import { DropZone } from '../../motion/DropZone.tsx';
import { FlyToTarget } from '../../motion/FlyToTarget.tsx';
import { LiveFeed, type FeedItem } from '../../motion/LiveFeed.tsx';
import { PipelineSteps } from '../../motion/PipelineSteps.tsx';
import { Reveal, Stagger } from '../../motion/Reveal.tsx';
import { TileWall } from '../../motion/TileWall.tsx';
import { Button } from '../../ui/Button.tsx';
import { Demo, Section } from './Demo.tsx';
import styles from './DevKit.module.css';
import { STEPS, STEPS_FAILED, STEPS_OFF, TILES } from './sampleData.ts';

const BATCHES = [
  { id: 'b1', label: 'Walsh letters (sample)', progress: 72, detail: 'Reading, 36 of 50' },
  { id: 'b2', label: 'Cork register (sample)', progress: 18, detail: 'Restoring' },
  { id: 'b3', label: 'Harbour tapes (sample)', detail: 'Waiting for a turn' },
  { id: 'b4', label: 'Parish photos (sample)', progress: 100, detail: 'Done', tone: 'ok' as const },
];

export function MotionSection(): ReactNode {
  const [feed, setFeed] = useState<readonly FeedItem[]>([{ id: 'f0', text: 'Sample: Postcard from Cork was read', time: 'now' }]);
  const [landed, setLanded] = useState<{ rect: DOMRect | null; n: number } | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const add = (): void => setFeed((f) => [{ id: `f${f.length}`, text: `Sample: page ${f.length + 1} was read`, time: 'now' }, ...f]);
  return (
    <Section id="motion" title="Motion">
      <Demo
        title="Drop zone"
        note="Hover or drop a file: a solid line draws round the dashed edge and a few specks fly out. Nothing is uploaded here."
      >
        <DropZone
          label="Drop your first photo or letter here"
          hint="Or press to choose files"
          accept="image/*,.pdf"
          onFiles={(fs) => setFiles(fs.map((f) => f.name))}
        />
        <p className={styles.note} role="status">
          {files.length ? `Chosen: ${files.join(', ')}` : 'No file chosen.'}
        </p>
        <DropZone label="Adding is off" disabledReason="Adding files is not switched on in this build." onFiles={() => undefined} />
      </Demo>
      <Demo title="Fly to target" note="A new thumbnail flies from where it was into its place in the list.">
        <div className={styles.row}>
          <Button
            variant="ghost"
            icon="plus"
            onClick={(e) => setLanded((l) => ({ rect: e.currentTarget.getBoundingClientRect(), n: (l?.n ?? 0) + 1 }))}
          >
            Add a sample thumbnail
          </Button>
        </div>
        <div className={styles.row}>
          {landed ? (
            <FlyToTarget key={landed.n} from={landed.rect}>
              <div className={styles.thumb}>#{landed.n}</div>
            </FlyToTarget>
          ) : (
            <span className={styles.note}>Nothing added yet.</span>
          )}
        </div>
      </Demo>
      <Demo title="Pipeline steps" note="Running, not connected (says why), and failed.">
        <PipelineSteps steps={STEPS} label="Steps for a sample file" />
        <PipelineSteps steps={STEPS_OFF} label="Steps that are not connected" />
        <PipelineSteps steps={STEPS_FAILED} label="Steps that stopped" />
      </Demo>
      <Demo title="Belt" note="Running batches drift past and pause under the pointer. With reduced motion it is a still list.">
        <Belt items={BATCHES} label="Batches that are running (sample)" />
        <Belt items={[]} label="No batches" />
      </Demo>
      <Demo title="Live feed" note="New rows slide in at the top.">
        <Button variant="ghost" icon="plus" onClick={add}>
          Add a row
        </Button>
        <LiveFeed items={feed} label="Recent activity (sample)" />
        <LiveFeed items={[]} label="Empty feed" empty="Nothing has happened yet." />
      </Demo>
      <Demo title="Reveal and stagger" note="Fade and lift into view; a list one after another.">
        <Reveal>
          <p className={styles.note}>This line reveals when it scrolls into view.</p>
        </Reveal>
        <ul className={styles.list}>
          <Stagger>
            {['First', 'Second', 'Third', 'Fourth'].map((t) => (
              <li key={t}>{t}</li>
            ))}
          </Stagger>
        </ul>
      </Demo>
      <Demo title="Tile wall" note="A wave from the top left. Hover a picture.">
        <TileWall tiles={TILES} label="Sample pictures" columns={5} onOpen={() => undefined} />
        <TileWall tiles={[]} label="Empty wall" />
      </Demo>
    </Section>
  );
}
