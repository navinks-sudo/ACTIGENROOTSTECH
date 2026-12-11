import type { ReactNode } from 'react';
import { useRoute } from '../../router.tsx';
import { RouteFrame } from '../RouteFrame.tsx';
import { StudioProvider } from './context.tsx';
import { matchStudio } from './routes.ts';
import { StudioShell } from './shell/StudioShell.tsx';

/** The Enterprise Studio: its own frame (top bar and rail) around whichever Studio page the address names, or around `children` (the archive pages). */
export function StudioApp({ children }: { children?: ReactNode }): ReactNode {
  const { path } = useRoute();
  const hit = matchStudio(path);
  return (
    <StudioProvider>
      <StudioShell>
        <RouteFrame name="this Studio page" resetKey={path}>
          {children ?? (hit ? <hit.route.Page params={hit.params} /> : null)}
        </RouteFrame>
      </StudioShell>
    </StudioProvider>
  );
}
