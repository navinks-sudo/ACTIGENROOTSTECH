import type { PipelineStep } from '../../motion/PipelineSteps.tsx';
import type { QueueRow } from './useUploadQueue.ts';

const NOT_CONNECTED = 'The reading engine is not connected yet.';

/** The five steps the Add anything page shows for a file. Only the first is real: the file is saved, and checked for viruses where the scanner is installed. The rest need the AI engine, which is not connected: they say so and never show a result. */
export function stepsFor(row: Pick<QueueRow, 'state' | 'pct' | 'error' | 'saved'> | undefined): PipelineStep[] {
  const save: PipelineStep['state'] =
    row?.state === 'done' ? 'done' : row?.state === 'sending' ? 'running' : row?.state === 'failed' ? 'failed' : 'waiting';
  const detail =
    row?.state === 'sending'
      ? `${row.pct}% sent`
      : row?.state === 'failed'
        ? (row.error ?? 'It was not added.')
        : row?.state === 'done'
          ? row.saved?.scan === 'clean'
            ? 'Saved safely and checked for viruses.'
            : 'Saved safely. The virus scanner is not installed.'
          : undefined;
  return [
    { id: 'save', label: 'Added and saved safely', state: save, ...(detail ? { detail } : {}) },
    { id: 'read', label: 'Reading the writing', state: 'notConnected', detail: NOT_CONNECTED },
    { id: 'tidy', label: 'Tidying the picture', state: 'notConnected' },
    { id: 'find', label: 'Finding people, places and dates', state: 'notConnected' },
    { id: 'check', label: 'Ready for you to check', state: 'notConnected' },
  ];
}
