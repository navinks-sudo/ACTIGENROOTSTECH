import { useState, type ReactNode } from 'react';
import { ErrorState } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs, type TabItem } from '../../ui/Tabs.tsx';
import { useAccess } from '../roots/access.ts';
import { Guardrails } from '../roots/Imagine.tsx';
import { Denied, RootsNav, SampleStrip, pageById } from '../roots/kit.tsx';
import k from '../roots/Roots.module.css';
import { EraTab, GrandpaTab, MeTab, SameAgeTab, TimelineTab, WhoseTab } from './Tabs.tsx';

const page = pageById('time-lens');
const TABS: readonly (TabItem & { tool: number })[] = [
  { id: 'grandpa', label: 'Grandpa through the years', icon: 'history', tool: 127 },
  { id: 'me', label: 'Me through the years', icon: 'user', tool: 128 },
  { id: 'era', label: 'Me in their time', icon: 'clock', tool: 129 },
  { id: 'same', label: 'Same age side by side', icon: 'compare', tool: 130 },
  { id: 'timeline', label: 'Family face timeline', icon: 'face', tool: 131 },
  { id: 'whose', label: 'Whose features?', icon: 'users', tool: 132 },
];

/** Time Lens: faces across time, for fun. Every picture says AI imagined; nothing is made until a picture engine is connected. */
export function TimeLensPage(): ReactNode {
  const { loading, error, reload, may, pages } = useAccess();
  const [tab, setTab] = useState('grandpa');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageHeader title="Time Lens" sub="Opening" />;
  const items = TABS.filter((x) => may(x.tool));
  if (!items.length) return <Denied page={page} />;
  const shown = items.some((x) => x.id === tab) ? tab : (items[0]?.id ?? 'grandpa');
  return (
    <div className={k.stack}>
      <PageHeader
        title="Time Lens"
        sub="See faces across time: Grandpa today, you in 2080, you in Grandpa’s day, and the family face through the generations."
        actions={
          <Chip tone="amber" icon="sparkle">
            For fun · never added to the tree
          </Chip>
        }
      />
      <SampleStrip>
        The family and the photos are examples, and every picture would be labelled “AI imagined”. Nothing here is a reading of your files.
      </SampleStrip>
      <Tabs items={items} value={shown} onChange={setTab} label="Time Lens views" idBase="lens" />
      <div role="tabpanel" aria-labelledby={`lens-tab-${shown}`}>
        {shown === 'grandpa' ? <GrandpaTab /> : null}
        {shown === 'me' ? <MeTab /> : null}
        {shown === 'era' ? <EraTab /> : null}
        {shown === 'same' ? <SameAgeTab /> : null}
        {shown === 'timeline' ? <TimelineTab mayFaces={may(77) || may(91)} /> : null}
        {shown === 'whose' ? <WhoseTab /> : null}
      </div>
      <Guardrails />
      <RootsNav current="time-lens" pages={pages} />
    </div>
  );
}
