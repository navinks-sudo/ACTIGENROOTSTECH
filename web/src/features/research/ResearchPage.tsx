import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ErrorState } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs, type TabItem } from '../../ui/Tabs.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { useAccess } from '../roots/access.ts';
import { Denied, DiaryButton, RootsNav, SampleStrip, pageById } from '../roots/kit.tsx';
import k from '../roots/Roots.module.css';
import { Research } from '../toolboards/extras.tsx';
import {
  BRICK,
  CITES,
  CLUSTERS,
  GAPS,
  MARKS,
  MATCHES,
  MEMORY,
  PROOF,
  SOURCES,
  SPAN,
  proofText,
  type Match,
  type Source,
} from './sample.ts';
import r from './Research.module.css';

const page = pageById('research');
const TABS: readonly (TabItem & { tools: readonly number[] })[] = [
  { id: 'conflicts', label: 'Conflict board', icon: 'compare', tools: [86, 88] },
  { id: 'proof', label: 'Proof report', icon: 'file', tools: [89] },
  { id: 'gaps', label: 'Gap finder', icon: 'cal', tools: [104] },
  { id: 'brick', label: 'Brick-wall breaker', icon: 'wand', tools: [105] },
  { id: 'dna', label: 'DNA bridge', icon: 'cpu', tools: [90] },
  { id: 'diary', label: 'My research diary', icon: 'edit', tools: [146] },
];
const pct = (y: number): number => ((y - SPAN.from) / (SPAN.to - SPAN.from)) * 100;

/** A short "working" beat, then done. The result is prepared, so this only paces it. */
function useBeat(ms: number): { done: boolean; busy: boolean; go: () => void } {
  const [s, setS] = useState<'idle' | 'busy' | 'done'>('idle');
  const t = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(t.current), []);
  return {
    done: s === 'done',
    busy: s === 'busy',
    go: () => {
      setS('busy');
      t.current = window.setTimeout(() => setS('done'), ms);
    },
  };
}

function Conflicts({ canDiary, onAdded }: { canDiary: boolean; onAdded: () => void }): ReactNode {
  const cols: readonly Column<Source>[] = [
    { id: 's', header: 'Source', cell: (x) => <b>{x.name}</b>, sortValue: (x) => x.name, sortWords: ['A to Z', 'Z to A'] },
    { id: 'w', header: 'What it says', cell: (x) => x.says },
    {
      id: 'y',
      header: 'Year',
      cell: (x) => <Chip tone={x.agrees ? 'ok' : 'amber'}>{x.year}</Chip>,
      sortValue: (x) => x.year,
      sortWords: ['earliest first', 'latest first'],
    },
    { id: 'c', header: 'How much it counts', cell: (x) => x.weight, phoneHidden: true },
  ];
  return (
    <div className={r.two}>
      <section className={k.panel} aria-labelledby="cf-title">
        <div className={k.between}>
          <h2 id="cf-title">When was Nora Hart born?</h2>
          <Chip tone="amber" icon="compare">
            5 sources disagree
          </Chip>
        </div>
        <Collection<Source>
          id="research-conflicts"
          label="Sources for Nora’s birth year"
          items={SOURCES}
          defaultView="table"
          mirrorUrl={false}
          getKey={(x) => x.id}
          getLabel={(x) => x.name}
          columns={cols}
          renderCard={(x) => <CollectionCard title={x.name} icon="file" facts={[x.says, x.year, x.weight]} />}
          renderThumb={(x) => <CollectionThumb caption={`${x.name}: ${x.year}`} icon="file" />}
        />
      </section>
      <section className={k.panel} aria-labelledby="cf-ai">
        <h2 id="cf-ai">AI assessment</h2>
        <p className={r.verdict}>
          <span className={k.small}>MOST LIKELY</span>
          <br />
          <b>Born 1880</b> <Chip tone="ok">3 of 5 sources</Chip>
        </p>
        <p>
          The three earliest records, made closest to the events, all point to 1880. The death certificate was given by her son 60 years
          later, and the headstone was carved after her death, so both are weaker evidence for her birth year.
        </p>
        <SampleStrip>A prepared example. You decide.</SampleStrip>
      </section>
      <section className={`${k.panel} ${r.wide}`} aria-labelledby="mv-title">
        <h2 id="mv-title">Memory against records</h2>
        <p>
          <Chip tone="amber">Family memory</Chip> {MEMORY.said}
        </p>
        <p>
          <Chip tone="ok">From a record</Chip> {MEMORY.record}
        </p>
        <p>{MEMORY.reading}</p>
        {canDiary ? (
          <DiaryButton
            title={`Search: ${MEMORY.next}`}
            why="The tape and the passenger list disagree about whether Nora travelled alone."
            onAdded={onAdded}
          />
        ) : null}
      </section>
    </div>
  );
}

function Proof({ canDiary, onAdded }: { canDiary: boolean; onAdded: () => void }): ReactNode {
  const [copied, setCopied] = useState(false);
  const copy = (): void => {
    void navigator.clipboard.writeText(proofText()).then(() => setCopied(true));
  };
  return (
    <section className={k.panel} aria-labelledby="pf-title">
      <div className={k.between}>
        <h2 id="pf-title">Proof report: Nora Hart’s birth year</h2>
        <span className={k.row}>
          <Chip tone="amber">AI draft · edit before sharing</Chip>
          <Button size="sm" variant="ghost" icon="link" onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </span>
      </div>
      <SampleStrip>A prepared example report. The sources are made-up records marked “sample”.</SampleStrip>
      <div className={r.proof}>
        {PROOF.map(([h, t]) => (
          <div key={h}>
            <h3>{h}</h3>
            <p>{t}</p>
          </div>
        ))}
        <h3>Sources</h3>
        <ol className={r.cites}>
          {CITES.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
      </div>
      {canDiary ? (
        <p>
          <DiaryButton
            title="Proof report draft: Nora Hart’s birth year"
            why={proofText()}
            label="Save this report to my diary"
            onAdded={onAdded}
          />
        </p>
      ) : null}
    </section>
  );
}

function Gaps({ canDiary, onAdded }: { canDiary: boolean; onAdded: () => void }): ReactNode {
  type Row = { id: string; year: string; what: string; gap: boolean };
  const rows: readonly Row[] = [
    ...MARKS.map((m) => ({ id: `m${m.year}`, year: String(m.year), what: m.what, gap: false })),
    ...GAPS.map((g) => ({ id: `g${g.from}`, year: `${g.from} to ${g.to}`, what: g.what, gap: true })),
  ].sort((a, b) => a.year.localeCompare(b.year));
  const cols: readonly Column<Row>[] = [
    { id: 'y', header: 'When', cell: (x) => <b>{x.year}</b>, sortValue: (x) => x.year, sortWords: ['earliest first', 'latest first'] },
    { id: 'w', header: 'What we have', cell: (x) => x.what },
    {
      id: 'k',
      header: 'Kind',
      cell: (x) => <Chip tone={x.gap ? 'amber' : 'ok'}>{x.gap ? 'Gap' : 'Record'}</Chip>,
      sortValue: (x) => (x.gap ? 1 : 0),
    },
  ];
  return (
    <section className={k.panel} aria-labelledby="gp-title">
      <div className={k.between}>
        <h2 id="gp-title">James Walsh, 1878 to 1951: where are the gaps?</h2>
        <Chip tone="amber" icon="cal">
          2 gaps found
        </Chip>
      </div>
      <SampleStrip>A prepared example about a made-up person.</SampleStrip>
      <div className={r.track} aria-hidden="true">
        {GAPS.map((g) => (
          <span key={g.from} className={r.band} style={cssVars({ '--l': `${pct(g.from)}%`, '--w': `${pct(g.to) - pct(g.from)}%` })} />
        ))}
        {MARKS.map((m) => (
          <span key={m.year} className={r.dot} style={cssVars({ '--l': `${pct(m.year)}%` })}>
            <b>{m.year}</b>
          </span>
        ))}
      </div>
      <Collection<Row>
        id="research-gaps"
        label="Records and gaps"
        items={rows}
        defaultView="table"
        mirrorUrl={false}
        getKey={(x) => x.id}
        getLabel={(x) => `${x.year} ${x.what}`}
        columns={cols}
        renderCard={(x) => <CollectionCard title={x.what} icon={x.gap ? 'alert' : 'file'} facts={[x.year, x.gap ? 'Gap' : 'Record']} />}
        renderThumb={(x) => <CollectionThumb caption={`${x.year}: ${x.what}`} icon={x.gap ? 'alert' : 'file'} />}
      />
      <ol className={r.sugg} aria-label="Where to look">
        {GAPS.map((g, i) => (
          <li key={g.from}>
            <span className={r.num}>{i + 1}</span>
            <span>
              <b>
                {g.from} to {g.to}: {g.what}
              </b>
              <small>{g.try}</small>
            </span>
            <span className={k.row}>
              <Chip>{g.where}</Chip>
              {canDiary ? <DiaryButton title={`Search: ${g.what} (${g.where})`} why={g.try} label="Add" onAdded={onAdded} /> : null}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Brick({ canDiary, onAdded }: { canDiary: boolean; onAdded: () => void }): ReactNode {
  const beat = useBeat(1200);
  return (
    <section className={k.panel} aria-labelledby="bw-title">
      <div className={k.between}>
        <h2 id="bw-title">Brick wall: who were James Walsh’s parents?</h2>
        <Button icon="sparkle" state={beat.busy ? 'loading' : 'idle'} disabled={beat.done} onClick={beat.go}>
          {beat.done ? 'Done · 4 suggestions' : 'Find my next searches'}
        </Button>
      </div>
      <SampleStrip>The suggestions are a prepared example. They are not made by reading your records.</SampleStrip>
      <p>ACTIGEN would read your records, tapes and photos, spot what is missing, and say where to look next, with a reason for each.</p>
      {beat.done ? (
        <>
          <ol className={r.sugg} aria-label="Next searches">
            {BRICK.map((b, i) => (
              <li key={b.title}>
                <span className={r.num}>{i + 1}</span>
                <span>
                  <b>{b.title}</b>
                  <small>Why: {b.why}</small>
                </span>
                {canDiary ? <DiaryButton title={`Search: ${b.title}`} why={b.why} label="Add" onAdded={onAdded} /> : <span />}
              </li>
            ))}
          </ol>
          <NotConnected title="Reading your own records: not connected">
            No reading engine is switched on, so these four come from the example and nothing was read from your files.
          </NotConnected>
        </>
      ) : null}
    </section>
  );
}

function Dna(): ReactNode {
  const beat = useBeat(1100);
  const cols: readonly Column<Match>[] = [
    { id: 'm', header: 'Match', cell: (x) => <b>{x.who}</b>, sortValue: (x) => x.who },
    { id: 'c', header: 'Shared DNA', cell: (x) => `${x.cm} cM`, sortValue: (x) => x.cm, sortWords: ['least first', 'most first'] },
    { id: 'f', header: 'From', cell: (x) => x.from },
  ];
  return (
    <div className={r.two}>
      <section className={k.panel} aria-labelledby="dn-title">
        <div className={k.between}>
          <h2 id="dn-title">DNA match list (example)</h2>
          <Button icon="cpu" state={beat.busy ? 'loading' : 'idle'} disabled={beat.done} onClick={beat.go}>
            {beat.done ? 'Clustered' : 'Link matches to records'}
          </Button>
        </div>
        <SampleStrip>An example list. Initials only; a match list would stay private to the family space.</SampleStrip>
        <Collection<Match>
          id="research-dna"
          label="DNA matches"
          items={MATCHES}
          defaultView="table"
          mirrorUrl={false}
          getKey={(x) => x.id}
          getLabel={(x) => x.who}
          columns={cols}
          renderCard={(x) => <CollectionCard title={x.who} icon="user" facts={[`${x.cm} cM`, x.from]} />}
          renderThumb={(x) => <CollectionThumb caption={`${x.who}: ${x.cm} cM`} icon="user" />}
        />
        <NotConnected title="Importing your own match list: not connected">
          Match lists from DNA sites cannot be brought in yet. This list is an example.
        </NotConnected>
      </section>
      {beat.done ? (
        <section className={k.panel} aria-labelledby="dn-out">
          <h2 id="dn-out">What the documents say</h2>
          <div className={r.clus}>
            {CLUSTERS.map((c) => (
              <div key={c.name}>
                <b>{c.name}</b>
                <small>{c.text}</small>
              </div>
            ))}
          </div>
          <p className={k.hint}>Suggestions only. Each one would show the record it relies on.</p>
        </section>
      ) : null}
    </div>
  );
}

/** Research desk: evidence, conflicts and proof. The examples are prepared; the research diary is real. */
export function ResearchPage(): ReactNode {
  const { loading, error, reload, may, pages } = useAccess();
  const [tab, setTab] = useState('conflicts');
  const [version, setVersion] = useState(0);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageHeader title="Research desk" sub="Opening" />;
  const items = TABS.filter((x) => x.tools.some(may));
  if (!items.length) return <Denied page={page} />;
  const shown = items.some((x) => x.id === tab) ? tab : (items[0]?.id ?? 'conflicts');
  const canDiary = may(146);
  const added = (): void => setVersion((v) => v + 1);
  return (
    <div className={k.stack}>
      <PageHeader
        title="Research desk"
        sub="Evidence, conflicts and proof for the Walsh family. The examples are made up and marked “sample”."
        actions={
          <Chip tone="amber" icon="sparkle">
            AI draft · you decide
          </Chip>
        }
      />
      <Tabs items={items} value={shown} onChange={setTab} label="Research desk views" idBase="rs" />
      <div role="tabpanel" aria-labelledby={`rs-tab-${shown}`}>
        {shown === 'conflicts' ? <Conflicts canDiary={canDiary} onAdded={added} /> : null}
        {shown === 'proof' ? <Proof canDiary={canDiary} onAdded={added} /> : null}
        {shown === 'gaps' ? <Gaps canDiary={canDiary} onAdded={added} /> : null}
        {shown === 'brick' ? <Brick canDiary={canDiary} onAdded={added} /> : null}
        {shown === 'dna' ? <Dna /> : null}
        {shown === 'diary' ? (
          <>
            <p className={k.hint}>
              <Icon name="edit" size={14} /> These notes are yours. Buttons marked “Add” elsewhere on this page save a note here.
            </p>
            <Research key={version} />
          </>
        ) : null}
      </div>
      <RootsNav current="research" pages={pages} />
    </div>
  );
}
