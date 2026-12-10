import { useState, type ReactNode } from 'react';
import { ErrorState } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs, type TabItem } from '../../ui/Tabs.tsx';
import { useAccess } from '../roots/access.ts';
import { Denied, RootsNav, SampleStrip, pageById } from '../roots/kit.tsx';
import k from '../roots/Roots.module.css';
import { DnaTab } from './DnaTab.tsx';
import { PhotoTab } from './PhotoTab.tsx';
import { WholeTab } from './WholeTab.tsx';

const PHOTO_TOOLS = [71, 73, 74, 75] as const;
const page = pageById('profiles');

/** Profiles from photos and DNA (the portal's Profile page). The results are prepared examples; the person's own photos and people are listed beside them, as theirs. */
export function ProfilesPage(): ReactNode {
  const { loading, error, reload, may, pages } = useAccess();
  const [tab, setTab] = useState('photo');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageHeader title="Profiles from photos and DNA" sub="Opening" />;
  const photo = PHOTO_TOOLS.some(may);
  const dna = may(90);
  if (!photo && !dna) return <Denied page={page} />;
  const items: TabItem[] = [
    ...(photo ? [{ id: 'photo', label: 'From a photo', icon: 'image' } as const] : []),
    ...(dna ? [{ id: 'dna', label: 'From DNA', icon: 'fingerprint' } as const] : []),
    { id: 'all', label: 'Everything together', icon: 'layers' },
  ];
  const shown = items.some((t) => t.id === tab) ? tab : (items[0]?.id ?? 'all');
  return (
    <div className={k.stack}>
      <PageHeader
        title="Profiles from photos and DNA"
        sub="ACTIGEN reads the clues in a photo or a DNA file and builds a profile. Every fact shows where it came from."
        actions={<Chip tone="amber">Preview · sample results</Chip>}
      />
      <SampleStrip>The results below are prepared examples about a made-up family. They are not a reading of your files.</SampleStrip>
      <Tabs items={items} value={shown} onChange={setTab} label="Profile source" idBase="profile" />
      <div role="tabpanel" aria-labelledby={`profile-tab-${shown}`}>
        {shown === 'photo' ? <PhotoTab canDiary={may(146)} /> : null}
        {shown === 'dna' ? <DnaTab canDiary={may(146)} /> : null}
        {shown === 'all' ? <WholeTab canDiary={may(146)} /> : null}
      </div>
      <RootsNav current="profiles" pages={pages} />
    </div>
  );
}
