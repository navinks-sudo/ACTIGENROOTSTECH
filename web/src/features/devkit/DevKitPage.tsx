import { useState, type ReactNode } from 'react';
import { MotionPreference, usePrefersReducedMotion } from '../../motion/preference.tsx';
import { ToggleButton } from '../../ui/Button.tsx';
import { CollectionSection } from './CollectionSection.tsx';
import { ButtonsSection } from './ButtonsSection.tsx';
import { ChartsSection } from './ChartsSection.tsx';
import { PartsSection } from './PartsSection.tsx';
import { MediaSection } from './MediaSection.tsx';
import { MotionSection } from './MotionSection.tsx';
import { SurfacesSection } from './SurfacesSection.tsx';
import styles from './DevKit.module.css';

const NAV = [
  ['buttons', 'Buttons and icons'],
  ['surfaces', 'Cards, chips, tabs'],
  ['charts', 'Numbers and charts'],
  ['views', 'Grid, thumbnails, table'],
  ['motion', 'Motion'],
  ['media', 'Pictures, sound, tree'],
  ['parts', 'Home parts, page tops'],
] as const;

/** /dev/kit: every shared component in every state, for reviewers. It replaces Storybook. It is not served in production. */
export function DevKitPage(): ReactNode {
  const asked = usePrefersReducedMotion();
  const [forced, setForced] = useState<boolean | null>(null);
  const reduced = forced ?? asked;
  return (
    <MotionPreference reduced={reduced}>
      <main className={styles.page}>
        <header className={styles.top}>
          <h1 className={styles.h1}>ACTIGEN design kit</h1>
          <p className={styles.note}>
            For designers and developers. Every shared component in every state. All names and numbers are made up. This page does not exist
            in production.
          </p>
          <div className={styles.row}>
            <ToggleButton pressed={reduced} onPressedChange={setForced} icon="eye">
              Reduced motion
            </ToggleButton>
            <nav aria-label="Sections" className={styles.nav}>
              {NAV.map(([id, label]) => (
                <a key={id} href={`#${id}`}>
                  {label}
                </a>
              ))}
            </nav>
          </div>
        </header>
        <ButtonsSection />
        <SurfacesSection />
        <ChartsSection />
        <CollectionSection />
        <MotionSection />
        <MediaSection />
        <PartsSection />
      </main>
    </MotionPreference>
  );
}
