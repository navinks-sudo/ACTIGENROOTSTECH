import type { ReactNode } from 'react';
import { HelpPage } from '../../help/HelpPage.tsx';
import { useCrumb } from '../context.tsx';
import kit from '../kit/kit.module.css';

/** The Help page inside the Studio frame. */
export function StudioHelp(): ReactNode {
  useCrumb('Help');
  return (
    <div className={kit.page}>
      <HelpPage />
    </div>
  );
}
