import type { ReactNode } from 'react';
import { pieces } from '../../../../shared/recordText.ts';
import { Button } from '../../ui/Button.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { SampleStrip } from '../roots/kit.tsx';
import { CENSUS_COLUMNS, censusRows } from './leftovers.ts';
import type { PageRow } from './model.ts';
import s from './Record.module.css';

// A prepared example household, made up for the demonstration: shown only in the sample space, only when nothing has been typed, and always labelled.
const SAMPLE: readonly (readonly string[])[] = [
  ['1', 'Agnes Thorne', 'Head', 'F', '', '', 'Widow', '', '', '', 'Laundress'],
  ['2', 'Walter Thorne', 'Son', 'M', '', '', 'Single', '', '', '', 'Errand boy'],
  ['3', 'Ruth Thorne', 'Daughter', 'F', '', '', 'Single', '', '', '', '[?Scholar?]'],
];

function Cell({ text }: { text: string }): ReactNode {
  return pieces(text).map((p, i) =>
    p.unsure ? (
      <span key={i} className={s.unsure} title="Not sure of this word">
        {p.text}
      </span>
    ) : (
      <span key={i}>{p.text}</span>
    ),
  );
}

/** A census page as a table. The rows are the lines a person typed with | between the columns; nothing is read from the picture. Reading it again and making people from it are not connected. */
export function Census({ pages, sample, onWords }: { pages: readonly PageRow[]; sample: boolean; onWords: () => void }): ReactNode {
  const rows = censusRows(pages);
  const shown = rows.length > 0 ? rows.map((r) => r.cells) : sample ? SAMPLE : [];
  return (
    <div className={s.stack}>
      {rows.length === 0 && sample ? (
        <SampleStrip>
          This is a prepared example household. It is not read from your page. Type your own rows in Words and they replace it.
        </SampleStrip>
      ) : null}
      {shown.length > 0 ? (
        <div className={s.scroll}>
          <table className={s.table}>
            <caption className={s.small}>
              {rows.length > 0 ? `${rows.length} typed rows. Marked words are ones nobody was sure about.` : 'Example rows'}
            </caption>
            <thead>
              <tr>
                {CENSUS_COLUMNS.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((cells, i) => (
                <tr key={i}>
                  {cells.map((c, k) => (
                    <td key={k}>
                      <Cell text={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={s.empty}>
          No rows typed yet. In Words, type one line for each person with a | between the columns: {CENSUS_COLUMNS.join(' | ')}. The table
          appears here.
        </p>
      )}
      <div className={s.row}>
        <Button variant="ghost" size="sm" icon="edit" onClick={onWords}>
          Type the rows in Words
        </Button>
      </div>
      <NotConnected title="Reading the table again: not connected">
        No reading engine is switched on, so the page cannot be read again for you. Your typed rows are kept as they are.
      </NotConnected>
      <NotConnected title="Making people from this page: not connected">
        Nobody is added to your tree from a census page automatically. Add the people yourself on the Family tree page, and use Export to
        take this table with you.
      </NotConnected>
    </div>
  );
}
