import type { ReactNode } from 'react';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Intake } from './Intake.tsx';

/** /app/tree/add: add people to the family tree from a reading result, typing, a list or words, checking each one first. */
export function AddPage(): ReactNode {
  return (
    <div>
      <PageHeader title="Add to your tree" sub="You will see everything first. Nothing is added until you say yes." />
      <Intake studio={false} />
    </div>
  );
}
