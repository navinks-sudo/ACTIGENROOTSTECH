import { useState, type ReactNode } from 'react';
import type { Out } from '../../../../../shared/api.ts';
import { misc } from '../../../../../shared/contract/misc.ts';
import { studio2 } from '../../../../../shared/contract/studio2.ts';
import { call } from '../../../api.ts';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Collection, CollectionCard, CollectionThumb, Dialog, type Column } from '../../../ui/index.ts';
import { useStudio } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { Panel } from '../kit/Panel.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';
import { ago } from '../projects/derive.ts';

type Row = Out<typeof misc.history>['rows'][number];
type Format = 'zip' | 'csv' | 'pdf' | 'all' | 'search';

/** Bytes in plain words ("12 KB", "3.4 MB"). */
export const sizeWords = (n: number): string =>
  n < 1024 ? `${n} bytes` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0)} MB`;
const what = (r: Row): string => (r.what === 'export.all' ? 'Everything in the workspace, as one zip' : 'This project');

/** Saves what the server sends as a file. Says "waiting" when an approval is needed first, or the reason in plain words when it could not. */
async function download(url: string): Promise<{ say: string; waiting: boolean } | null> {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (res.status === 202) return { say: 'An approval has been asked for. The export is made once a person approves it.', waiting: true };
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    const msg = typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string' ? body.error : '';
    return { say: msg || 'The export could not be made. Nothing was exported.', waiting: false };
  }
  const named = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1];
  const link = document.createElement('a');
  const href = URL.createObjectURL(await res.blob());
  link.href = href;
  link.download = named ?? 'actigen-export';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
  return null;
}

/** S5-09: what has been exported from this project, and a window to make a new export of it: a zip, the tags as a spreadsheet, a PDF of the typed pages, or a searchable PDF of its JPEG pictures. */
export function ExportsPanel({ id, name }: { id: string; name: string }): ReactNode {
  const me = useMe();
  const { level } = useStudio();
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>('zip');
  const [living, setLiving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [waiting, setWaiting] = useState(false);
  const mayList = level(144) !== 'Hidden';
  const history = useResource(
    () => (mayList ? call(misc.history, { limit: 50, offset: 0, q: 'export' }) : Promise.resolve({ rows: [], total: 0 })),
    `studio-exports-${mayList}`,
  );
  const whole = format === 'all';
  const preview = useResource(
    () =>
      !open
        ? Promise.resolve(null)
        : whole
          ? call(misc.exportPreview, { living: living ? '1' : '0' }).then((p) => ({ ...p, pictures: -1 }))
          : call(studio2.exportPreview, { project: id, living: living ? '1' : '0' }).then((p) => ({ ...p, people: -1 })),
    `studio-export-preview-${open}-${living}-${whole}`,
  );
  // "Request approval" may start an export: it waits until an Admin approves it
  const may = level(151) !== 'Hidden' && level(151) !== 'View only';
  const now = Date.now();
  const make = async (): Promise<void> => {
    setBusy(true);
    setProblem('');
    const url =
      format === 'all'
        ? `/api/export/all?living=${living ? '1' : '0'}`
        : `/api/studio/export?format=${format}&project=${encodeURIComponent(id)}&living=${living ? '1' : '0'}`;
    const said = await download(url).catch(() => ({ say: 'The export could not be made. Nothing was exported.', waiting: false }));
    setBusy(false);
    if (said) {
      setProblem(said.say);
      setWaiting(said.waiting);
    } else {
      setOpen(false);
      history.reload();
    }
  };
  const columns: Column<Row>[] = [
    { id: 'what', header: 'Export', sortValue: what, cell: (r) => <b>{what(r)}</b> },
    { id: 'by', header: 'By', sortValue: (r) => r.who, cell: (r) => r.who },
    { id: 'when', header: 'When', sortValue: (r) => r.at, sortWords: ['oldest first', 'newest first'], cell: (r) => ago(r.at, now) },
    { id: 'state', header: 'State', cell: () => <Chip tone="ok">Done</Chip> },
  ];
  return (
    <>
      <Panel
        title={`Exports of ${name}`}
        aside={
          may ? (
            <Button size="sm" icon="download" onClick={() => setOpen(true)}>
              New export
            </Button>
          ) : null
        }
      >
        {history.status === 'error' || !mayList ? (
          <p className={kit.empty}>The list of exports is not part of your role here.</p>
        ) : (
          <Collection
            id="studio-exports"
            label="Exports made so far"
            items={(history.data?.rows ?? []).filter((r) => r.what === 'export.all' || r.target === name)}
            loading={history.status === 'loading'}
            getKey={(r) => String(r.seq)}
            getLabel={what}
            columns={columns}
            defaultView="table"
            empty={<p>Nothing has been exported yet.</p>}
            renderCard={(r) => <CollectionCard icon="download" title={what(r)} facts={[r.who, ago(r.at, now)]} />}
            renderThumb={(r) => <CollectionThumb icon="download" caption={`${what(r)}, ${ago(r.at, now)}`} />}
          />
        )}
        <p className={kit.mutInline}>
          A project export takes only the files in {name} that you may see. The list above also shows exports of the whole workspace.
        </p>
      </Panel>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="New export"
        note={
          preview.data
            ? `${preview.data.files} files, ${preview.data.pages} typed pages${preview.data.people >= 0 ? `, ${preview.data.people} people` : ''}, about ${sizeWords(preview.data.bytes)}${preview.data.leftOut > 0 ? `. ${preview.data.leftOut} left out to protect people who might be alive` : ''}.`
            : 'Counting what would be in it.'
        }
        buttons={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              icon="download"
              state={busy ? 'loading' : 'idle'}
              disabled={format === 'search' && preview.data?.pictures === 0}
              onClick={() => void make()}
            >
              Export
            </Button>
          </>
        }
      >
        <fieldset className={layout.choices}>
          <legend className={layout.legend}>What to make</legend>
          {(
            [
              [
                'zip',
                'This project in one zip',
                'The original files, the typed pages and a list of everything. Not the family tree file.',
                'Working',
              ],
              [
                'csv',
                'Tags as a spreadsheet',
                'One row for each file: its kind, pages, who added it, and the people, places and years linked to it by hand.',
                'Working',
              ],
              [
                'pdf',
                'A PDF of the typed pages',
                'The words people typed, page by page. Plain letters only, and no picture of the page.',
                'Working',
              ],
              [
                'all',
                'Everything in the workspace',
                'One zip with every project, the family tree file and a list of everything.',
                'Working',
              ],
              [
                'search',
                'Searchable PDF with the page picture',
                'Each JPEG picture with typed words, one page for each typed page, with the words hidden on top so the PDF can be searched.',
                'Working',
              ],
            ] as const
          ).map(([key, title, line, word]) => (
            <label key={key} className={layout.choice}>
              <input type="radio" name="format" checked={format === key} onChange={() => setFormat(key)} />
              <span>
                <b>{title}</b> <StatusWord word={word} />
                <small>{line}</small>
              </span>
            </label>
          ))}
        </fieldset>
        {format === 'search' ? (
          <p className={kit.mutInline}>
            {preview.data?.pictures === 0 ? 'No JPEG picture in this project has typed words yet, so there is nothing to put in it. ' : ''}
            Only JPEG pictures can be placed for now. Other files are left out; the PDF of the typed pages above holds their words.
          </p>
        ) : null}
        {me.baseRole === 'Admin' ? (
          <label className={layout.choice}>
            <input type="checkbox" checked={living} onChange={(e) => setLiving(e.target.checked)} />
            <span>
              <b>Include people who might be alive</b>
              <small>Left out by default. Only an Admin can include them.</small>
            </span>
          </label>
        ) : null}
        {format === 'csv' ? (
          <p className={kit.mutInline}>
            Tags that a reading engine finds are not in it: no engine is switched on yet. It holds what people entered by hand.
          </p>
        ) : null}
        {problem ? (
          <p className={waiting ? kit.mutInline : kit.problemText} role={waiting ? 'status' : 'alert'}>
            {problem}
          </p>
        ) : null}
      </Dialog>
    </>
  );
}
