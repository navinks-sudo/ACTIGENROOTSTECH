import { lazy, type ReactNode } from 'react';
import { FeatureGate } from '../../pages/feature.tsx';
import { Link } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import s from './SpaceTools.module.css';

const RecordPage = lazy(() => import('./RecordPage.tsx').then((m) => ({ default: m.RecordPage })));
const HandsFreePage = lazy(() => import('./HandsFreePage.tsx').then((m) => ({ default: m.HandsFreePage })));
const OnThisDayPage = lazy(() => import('./OnThisDayPage.tsx').then((m) => ({ default: m.OnThisDayPage })));
const WebhooksPage = lazy(() => import('./WebhooksPage.tsx').then((m) => ({ default: m.WebhooksPage })));
const BrandPage = lazy(() => import('./BrandPage.tsx').then((m) => ({ default: m.BrandPage })));
const AiPage = lazy(() => import('./AiPage.tsx').then((m) => ({ default: m.AiPage })));

/** The features at /app/tools/<n> that have a working screen of their own, for every kind of account. Null for the rest. */
export function ownToolPage(n: number): ReactNode {
  const page = ownPage(n);
  return page ? (
    <FeatureGate n={n}>
      <FamilyFrame n={n}>{page}</FamilyFrame>
    </FeatureGate>
  ) : null;
}

/** Where a family goes after each of these screens. */
const NEXT: Readonly<Record<number, readonly [string, string]>> = {
  6: ['Open your recordings', '/app/audio'],
  7: ['Open your recordings', '/app/audio'],
  11: ['Open your documents', '/app/library'],
  143: ['Back to Home', '/app/home'],
  157: ['Open Settings', '/app/settings'],
  158: ['Open Settings', '/app/settings'],
  160: ['Use a tool on a file', '/app/tools'],
  161: ['Use a tool on a file', '/app/tools'],
};

/** In a family's app these screens get the same way back to the tools, and a next step, as every other tool page. The Studio has its own crumb line. */
function FamilyFrame({ n, children }: { n: number; children: ReactNode }): ReactNode {
  const me = useMe();
  const next = NEXT[n];
  if (me.accountType !== 'individual') return children;
  return (
    <>
      <nav className={s.back} aria-label="Back">
        <Link to="/app/tools">← All tools</Link>
      </nav>
      {children}
      {next ? (
        <p className={s.next}>
          Next: <Link to={next[1]}>{next[0]} →</Link>
        </p>
      ) : null}
    </>
  );
}

function ownPage(n: number): ReactNode {
  if (n === 6 || n === 7) return <RecordPage n={n} />;
  if (n === 11) return <HandsFreePage />;
  if (n === 143) return <OnThisDayPage />;
  if (n === 157) return <WebhooksPage />;
  if (n === 158) return <BrandPage />;
  if (n === 160 || n === 161) return <AiPage n={n} />;
  return null;
}
