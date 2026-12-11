import { Suspense, type ReactNode } from 'react';
import { PageTransition } from '../motion/PageTransition.tsx';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';
import { Skeleton } from '../ui.tsx';

/** The working pages of organisations and archives move less. */
const calm = (path: string): boolean => /^\/(studio|admin|operator)(\/|$)/.test(path);

/** Wraps one page: a crash shows a plain message here and nowhere else, and a page still loading shows a skeleton. Moving to another address clears the error.
 * Each new address fades in (PageTransition). */
export function RouteFrame({ name, resetKey, children }: { name: string; resetKey: string; children: ReactNode }): ReactNode {
  return (
    <PageTransition routeKey={resetKey} calm={calm(resetKey)}>
      <ErrorBoundary name={name} resetKey={resetKey}>
        <Suspense fallback={<Skeleton rows={5} />}>{children}</Suspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
