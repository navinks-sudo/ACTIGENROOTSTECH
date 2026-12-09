import { Suspense, type ReactNode } from 'react';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';
import { Skeleton } from '../ui.tsx';

/** Wraps one page: a crash shows a plain message here and nowhere else, and a page still loading shows a skeleton. Moving to another address clears the error. */
export function RouteFrame({ name, resetKey, children }: { name: string; resetKey: string; children: ReactNode }): ReactNode {
  return (
    <ErrorBoundary name={name} resetKey={resetKey}>
      <Suspense fallback={<Skeleton rows={5} />}>{children}</Suspense>
    </ErrorBoundary>
  );
}
