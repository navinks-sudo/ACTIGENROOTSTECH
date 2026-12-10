import type { ReactNode } from 'react';
import type { StudioParams } from '../routes.ts';
import { MediaPage } from './MediaPage.tsx';

export const AudioPage = ({ params }: { params: StudioParams }): ReactNode => <MediaPage params={params} kind="audio" />;
export const VideoPage = ({ params }: { params: StudioParams }): ReactNode => <MediaPage params={params} kind="video" />;
