import type { ReactNode } from 'react';
import type { StudioParams } from '../routes.ts';
import { ownToolPage } from '../../spacetools/routes.tsx';
import { StudioFeaturePage } from './StudioFeaturePage.tsx';

/** A "-studio" feature page (board series S12). */
export const ToolPage = ({ params }: { params: StudioParams }): ReactNode =>
  ownToolPage(Number(params.n)) ?? <StudioFeaturePage params={params} series="S12" />;
/** The same page seen as one role (board series S13). */
export const RolePage = ({ params }: { params: StudioParams }): ReactNode => <StudioFeaturePage params={params} series="S13" />;
