// One feature's page (S11-001 to S11-161, at /app/tools/<n>) for a person with a family account. The parts every page has are typed components made
// from the feature ledger and the role matrix (Parts.tsx). The Task card and the example cards are data: they are read from the feature's board into
// typed parts (task/parse.ts) and drawn by task/TaskView.tsx. SPECIAL_CARDS lists the features whose Task card is a component of its own.
import { Fragment, useMemo, type ReactNode } from 'react';
import { boards, type Board } from '../../../../shared/contract/boards.ts';
import { features, type FeatureDetail, type Result } from '../../../../shared/contract/features.ts';
import { RequestAccessCard } from '../../access.tsx';
import { call } from '../../api.ts';
import { useFrame } from '../../canvasView.tsx';
import { t } from '../../messages.ts';
import { useMe } from '../../session.tsx';
import { PageHead, StateView, useData } from '../../ui.tsx';
import { SampleResult, sampleFor } from '../samples/index.ts';
import { ResultsCard } from './Results.tsx';
import { ScanCoach } from './ScanCoach.tsx';
import { BuildNote, Header, IfWrong, Key, Recorded, ViewingAs, WhoCanDo } from './Parts.tsx';
import { compareWith, isRoleKey, readBoard, withLevel, type CardLetter } from './model.ts';
import { TaskView } from './task/TaskView.tsx';
import styles from './Tool.module.css';

/** Feature numbers whose Task card is a component of its own instead of the board's drawing: 2, the phone scan coach (it uses the camera). */
export const SPECIAL_CARDS: readonly number[] = [2];

export function ToolPage({ n, fallback }: { n: number; fallback?: ReactNode }): ReactNode {
  const detail = useData(() => call(features.detail, {}, { n }), `tool-${n}`);
  const board = useData(() => call(boards.forFeature, { series: 'S11' }, { n }), `tool-board-${n}`);
  const results = useData(() => call(features.results, {}, { n }), `tool-results-${n}`);
  if (board.status === 'error' && board.error?.status === 404 && fallback) return <>{fallback}</>;
  return (
    <StateView
      q={detail}
      rows={6}
      denied={(e) => (
        <>
          <PageHead title={t('feature.denied')} />
          <RequestAccessCard error={e} feature={n} />
        </>
      )}
    >
      {(d) => (
        <StateView q={board} rows={6}>
          {(b) => <Page d={d} board={b} n={n} results={results.data?.results ?? []} />}
        </StateView>
      )}
    </StateView>
  );
}
function Page({ d, board, n, results }: { d: FeatureDetail; board: Board; n: number; results: readonly Result[] }): ReactNode {
  const me = useMe();
  const b = useMemo(() => readBoard(board), [board]);
  // The page area clips as the board does, and the menu marks the board's own entry.
  const clip = /overflow:\s*hidden/.test(b.mainStyle) ? ' clip' : '';
  useFrame({ navOn: b.navOn, mainClass: `${b.mainClass.replace(/^main\b\s*/, '')}${clip}`.trim(), mainStyle: b.mainStyle });
  const mine = isRoleKey(me.baseRole) ? me.baseRole : 'Viewer';
  const sentence = compareWith({ restricted: Boolean(b.cards.R), denied: Boolean(b.cards.D ?? b.cards.Dn) });
  const card = (letter: CardLetter): ReactNode => {
    if (letter === 'W') return <WhoCanDo key={letter} d={d} mine={mine} />;
    if (letter === 'U') return <Recorded key={letter} d={d} />;
    if (letter === 'A') {
      const [head, said, note] = d.wrong;
      if (head !== undefined && said !== undefined && note !== undefined) return <IfWrong key={letter} lines={[head, said, note]} />;
    }
    if (letter === 'M' && n === 2) return <ScanCoach key={letter} />;
    const el = b.cards[letter];
    if (!el) return null;
    const view = <TaskView key={letter} nodes={[withLevel(el, d.cells)]} />;
    // the prepared example sits right under the Task card, so what the tool shows and what it would make read together
    return letter === 'M' && sampleFor(n) ? (
      <Fragment key={letter}>
        {view}
        <SampleResult no={n} />
      </Fragment>
    ) : (
      view
    );
  };
  const below = useMemo(() => (b.deniedBelow && b.cards.D ? [withLevel(b.cards.D, d.cells)] : []), [b, d.cells]);
  return (
    <>
      <Header d={d} />
      <ViewingAs name={me.name} roleKey={mine} roleLabel={me.roleLabel} sentence={sentence} />
      <div className={styles.grid}>
        {b.columns.map((col, i) => (
          <div key={i} className={styles.column}>
            {col.map(card)}
          </div>
        ))}
      </div>
      {below.length ? <TaskView nodes={below} /> : null}
      {results.length ? <ResultsCard results={results} feature={n} /> : null}
      <BuildNote d={d} tail={b.noteTail} />
      <Key />
    </>
  );
}
