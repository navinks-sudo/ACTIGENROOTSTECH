import type { ReactNode } from 'react';
import { features } from '../../../../../shared/contract/features.ts';
import { call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { useResource } from '../hooks.ts';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import styles from './files.module.css';
import { toolHref } from './toolsFor.ts';

/** What the tools found about this file: checked results first, then those waiting for a check. Each links back to its tool. */
export function FileResults({ fileId }: { fileId: string }): ReactNode {
  const res = useResource(() => call(features.fileResults, {}, { id: fileId }), `file-results-${fileId}`);
  const list = useResource(() => call(features.list, {}), 'studio-tool-catalog');
  const family = useMe().accountType === 'individual';
  const title = (n: number): string => list.data?.features.find((f) => f.no === n)?.title ?? 'A tool';
  return (
    <Panel title="Found by tools">
      <Status q={res} rows={1}>
        {(d) => {
          const shown = d.results
            .filter((r) => r.state !== 'rejected')
            .sort((a, b) => (a.state === 'accepted' ? -1 : b.state === 'accepted' ? 1 : 0));
          return shown.length === 0 ? (
            <p className={kit.empty}>Nothing yet. Use Tools to run one on this file; a checked result shows here.</p>
          ) : (
            <ul className={styles.found}>
              {shown.map((r) => (
                <li key={r.id}>
                  <Link className={kit.link} to={toolHref(family, r.featureNo, fileId)}>
                    {title(r.featureNo)}
                  </Link>
                  <span>{Object.values(r.body).map(String).join(' · ')}</span>
                  <Chip tone={r.state === 'accepted' ? 'ok' : 'amber'}>{r.state === 'accepted' ? 'Checked' : 'Waiting for a check'}</Chip>
                </li>
              ))}
            </ul>
          );
        }}
      </Status>
    </Panel>
  );
}
