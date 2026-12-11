import { useState, type ReactNode } from 'react';
import { people } from '../../../../../shared/contract/people.ts';
import { call } from '../../../api.ts';
import { Button } from '../../../ui/Button.tsx';
import { Intake } from '../../family/Intake.tsx';
import { useCrumb, useStudio } from '../context.tsx';
import { saveText } from '../kit/download.ts';
import { NotConnected } from '../kit/NotConnected.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import kit from '../kit/kit.module.css';
import { say } from '../research/common.tsx';

/** People from records (Module 2, Studio view): the same intake as the family screen, with the source of every suggestion, match scores and reasons, Accept all, and the tree file. */
export function IntakePage(): ReactNode {
  useCrumb('Add people from records', [{ label: 'People', to: '/studio/people' }]);
  const { level } = useStudio();
  const [said, setSaid] = useState<string | null>(null);
  const gedcom = async (): Promise<void> => {
    try {
      const r = await call(people.gedcom, { living: '0' });
      saveText('family-tree.ged', r.text, 'text/plain');
      setSaid(`${r.people} people saved to the tree file. ${r.leftOut} left out because they may be alive.`);
    } catch (e) {
      setSaid(say(e));
    }
  };
  return (
    <div className={kit.page}>
      <PageHeader
        title="Add people from records"
        sub="Reading results, typed lists and spoken words become suggestions. Each one shows where it came from; nothing is saved until someone accepts it."
        actions={
          level(137) !== 'Hidden' ? (
            <Button variant="ghost" icon="download" onClick={() => void gedcom()}>
              Tree file (GEDCOM)
            </Button>
          ) : null
        }
      />
      {said ? (
        <p className={kit.mutInline} role="status">
          {said}
        </p>
      ) : null}
      <Intake studio />
      <NotConnected
        what="Setting up a project by chat"
        why="Describing a project in your own words and getting proposed settings back needs a language engine, which is not connected. Settings are chosen on the project page. When it is connected it will only propose settings; a person applies them."
      />
    </div>
  );
}
