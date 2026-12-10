import { lazy, type ReactNode } from 'react';
import { FeatureGate } from '../../pages/feature.tsx';

const RecordPage = lazy(() => import('./RecordPage.tsx').then((m) => ({ default: m.RecordPage })));
const HandsFreePage = lazy(() => import('./HandsFreePage.tsx').then((m) => ({ default: m.HandsFreePage })));
const OnThisDayPage = lazy(() => import('./OnThisDayPage.tsx').then((m) => ({ default: m.OnThisDayPage })));
const WebhooksPage = lazy(() => import('./WebhooksPage.tsx').then((m) => ({ default: m.WebhooksPage })));
const BrandPage = lazy(() => import('./BrandPage.tsx').then((m) => ({ default: m.BrandPage })));
const AiPage = lazy(() => import('./AiPage.tsx').then((m) => ({ default: m.AiPage })));

/** The features at /app/tools/<n> that have a working screen of their own, for every kind of account. Null for the rest. */
export function ownToolPage(n: number): ReactNode {
  const page = ownPage(n);
  return page ? <FeatureGate n={n}>{page}</FeatureGate> : null;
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
