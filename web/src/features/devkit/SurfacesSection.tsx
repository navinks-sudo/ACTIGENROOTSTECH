import { useState, type ReactNode } from 'react';
import { SpotlightCard } from '../../motion/SpotlightCard.tsx';
import { Card, CardLink } from '../../ui/Card.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import { Demo, Section } from './Demo.tsx';
import styles from './DevKit.module.css';

const TABS = [
  { id: 'docs', label: 'Documents', icon: 'file' },
  { id: 'photos', label: 'Photos', icon: 'image' },
  { id: 'tapes', label: 'Tapes', icon: 'mic' },
] as const;

export function SurfacesSection(): ReactNode {
  const [tab, setTab] = useState('docs');
  const [chips, setChips] = useState<readonly string[]>(['Letters']);
  const toggle = (c: string): void => setChips((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));
  return (
    <Section id="surfaces" title="Cards, chips and tabs">
      <Demo
        title="Card"
        note="A plain card does nothing on hover (nothing on it is pressable). A card that is one link lifts, sinks on press and shows a focus ring."
        replay={false}
      >
        <div className={styles.row}>
          <Card>Plain card</Card>
          <CardLink to="/dev/kit">Link card</CardLink>
          <CardLink to="/dev/kit" force="hover">
            Link card (hover shown)
          </CardLink>
        </div>
      </Demo>
      <Demo title="Spotlight card" note="A soft light follows the pointer. Move across it.">
        <div className={styles.row}>
          <SpotlightCard interactive>
            <div className={styles.pad}>
              <b>Photos</b>
              <p className={styles.note}>Sample: 58 photos</p>
            </div>
          </SpotlightCard>
        </div>
      </Demo>
      <Demo title="Chips" note="A chip with no action is a label. With an action it is a button that can be on or off." replay={false}>
        <div className={styles.row}>
          <Chip>Label</Chip>
          <Chip tone="teal" icon="check">
            Done
          </Chip>
          <Chip tone="amber" icon="alert">
            Needs a check
          </Chip>
          <Chip tone="red">Stopped</Chip>
          <Chip tone="ok">Ready</Chip>
          {['Letters', 'Photos', 'Films'].map((c) => (
            <Chip key={c} onClick={() => toggle(c)} selected={chips.includes(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </Demo>
      <Demo title="Tabs" note="The pill glides. Arrow keys, Home and End move between tabs." replay={false}>
        <Tabs items={TABS} value={tab} onChange={setTab} label="Kinds of things" idBase="kit" />
        <p role="tabpanel" aria-labelledby={`kit-tab-${tab}`} className={styles.note}>
          Showing: {tab}
        </p>
      </Demo>
    </Section>
  );
}
