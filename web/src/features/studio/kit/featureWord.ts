import type { FeatureCard } from '../../../../../shared/contract/features.ts';
import type { Word } from './StatusWord.tsx';

/** The honest word for a feature's screen. "Built except the AI part" says Not connected until a reading engine is switched on. */
export const featureWord = (card: Pick<FeatureCard, 'status'>, engineOn: boolean): Word =>
  card.status === 'built' ? 'Working' : card.status === 'built_except_ai' && !engineOn ? 'Not connected' : 'Preview';
