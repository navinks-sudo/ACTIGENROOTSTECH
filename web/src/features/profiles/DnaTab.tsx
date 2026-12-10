import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { cx } from '../../ui/cx.ts';
import { ConfidenceChip, DiaryButton, Workbench } from '../roots/kit.tsx';
import k from '../roots/Roots.module.css';
import { CHROMOSOMES, DNA_INFERENCES, MATCHES, ORIGINS, SHARED, type Match } from './sample.ts';
import p from './Profiles.module.css';

const W = 560;
const ROW = 13;
const LABEL = 26;
const scale = (v: number): number => ((W - LABEL - 8) * v) / (CHROMOSOMES[0] ?? 1);

/** The chromosomes with every match's shared pieces drawn on them. Choosing a match lights its pieces. */
function Chromosomes({ sel }: { sel: string | null }): ReactNode {
  return (
    <svg
      className={cx(p.chromo, sel && p.dim)}
      viewBox={`0 0 ${W} ${16 + CHROMOSOMES.length * ROW}`}
      role="img"
      aria-label="Chromosomes 1 to 22 with the pieces of DNA shared with each match. The table below lists the same matches."
    >
      {CHROMOSOMES.map((len, i) => {
        const y = 8 + i * ROW;
        return (
          <g key={i}>
            <text x={0} y={y + 8}>
              {i + 1}
            </text>
            <rect className={p.bar} x={LABEL} y={y + 1} width={scale(len)} height={8} rx={4} />
            {MATCHES.flatMap((m) =>
              m.pieces
                .filter((s) => s[0] === i + 1)
                .map(([, a, b]) => (
                  <rect
                    key={`${m.key}-${a}`}
                    className={cx(p.seg, sel === m.key && p.on)}
                    x={LABEL + scale(a)}
                    y={y + 1}
                    width={scale(b - a)}
                    height={8}
                    rx={2}
                    fill={m.tone}
                  >
                    <title>{`${m.initials}, chromosome ${i + 1}, ${b - a} cM`}</title>
                  </rect>
                )),
            )}
          </g>
        );
      })}
      {SHARED.map(([c, a, b]) => (
        <rect key={c} className={p.same} x={LABEL + scale(a) - 1} y={8 + (c - 1) * ROW - 1} width={scale(b - a) + 2} height={12} rx={3}>
          <title>{`Same piece shared by two matches: chromosome ${c}`}</title>
        </rect>
      ))}
    </svg>
  );
}

export function DnaTab({ canDiary }: { canDiary: boolean }): ReactNode {
  const [sel, setSel] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const tour = (): void => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = ['MD', 'KH', 'JO', 'PW', ''].map((key, i) => window.setTimeout(() => setSel(key || null), i * 900));
  };
  const columns: readonly Column<Match>[] = [
    {
      id: 'm',
      header: 'Match',
      cell: (m) => (
        <span className={p.key} style={cssVars({ '--c': m.tone })}>
          <i />
          <b>{m.initials}</b>
          {sel === m.key ? <Chip tone="teal">Shown</Chip> : null}
        </span>
      ),
      sortValue: (m) => m.initials,
    },
    { id: 'cm', header: 'Shared DNA', cell: (m) => `${m.cm} cM`, sortValue: (m) => m.cm, sortWords: ['least first', 'most first'] },
    { id: 'n', header: 'Pieces', cell: (m) => m.pieces.length, sortValue: (m) => m.pieces.length, phoneHidden: true },
    { id: 'from', header: 'From', cell: (m) => m.from, phoneHidden: true },
  ];
  return (
    <div className={k.stack}>
      <Workbench
        original={
          <>
            <div className={k.between}>
              <div>
                <b>An example DNA file</b>
                <div className={k.small}>Raw file in a common format · 631,955 markers · sample file, made up</div>
              </div>
              <Chip tone="amber" icon="flag">
                Sample
              </Chip>
            </div>
            <Chromosomes sel={sel} />
            <p className={p.keys}>
              {MATCHES.map((m) => (
                <span key={m.key} className={p.key} style={cssVars({ '--c': m.tone })}>
                  <i />
                  {m.initials}
                </span>
              ))}
            </p>
            <Collection<Match>
              id="profiles-dna"
              label="DNA matches"
              items={MATCHES}
              defaultView="table"
              mirrorUrl={false}
              getKey={(m) => m.key}
              getLabel={(m) => m.initials}
              columns={columns}
              onOpen={(m) => setSel(sel === m.key ? null : m.key)}
              renderCard={(m) => <CollectionCard title={m.initials} icon="fingerprint" facts={[`${m.cm} cM`, m.from]} />}
              renderThumb={(m) => <CollectionThumb caption={`${m.initials} · ${m.cm} cM`} icon="fingerprint" />}
            />
            <p className={k.hint}>Choose a match to light up the DNA you share. Initials only.</p>
          </>
        }
        found={
          <>
            <h3>
              Where your DNA points <span className={k.small}>· estimate, sample</span>
            </h3>
            <div className={p.origins}>
              {ORIGINS.map(([place, pct, tone]) => (
                <div key={place} className={p.origin}>
                  <span>{place}</span>
                  <span className={k.bar} style={cssVars({ '--w': `${pct}%` })}>
                    <i style={cssVars({ '--c': tone })} />
                  </span>
                  <b>{pct}%</b>
                </div>
              ))}
            </div>
            <p className={k.hint}>Fits the tree: Walsh line from Donegal, Hart line from Eastbourne.</p>
            <h3 className={p.gap}>Who your matches are</h3>
            <ul className={k.list}>
              {MATCHES.map((m) => (
                <li
                  key={m.key}
                  className={cx(k.rowItem, p.rel, sel === m.key && p.on)}
                  tabIndex={0}
                  onPointerEnter={() => setSel(m.key)}
                  onPointerLeave={() => setSel(null)}
                  onFocus={() => setSel(m.key)}
                  onBlur={() => setSel(null)}
                >
                  <span className={k.between}>
                    <span className={p.key} style={cssVars({ '--c': m.tone })}>
                      <i />
                      <b>{m.initials}</b> <span className={k.small}>{m.cm} cM</span>
                    </span>
                    <ConfidenceChip level={m.level} />
                  </span>
                  <span className={p.scale} style={cssVars({ '--at': `${Math.min(100, (m.cm / 600) * 100)}%` })} aria-hidden="true">
                    <i />
                  </span>
                  <span className={k.small}>{m.range}</span>
                  <span>{m.fit}</span>
                </li>
              ))}
            </ul>
            <h3 className={p.gap}>What it tells us</h3>
            <ul className={k.list}>
              {DNA_INFERENCES.map((x) => (
                <li key={x.title} className={k.rowItem}>
                  <span className={k.between}>
                    <b>{x.title}</b>
                    <ConfidenceChip level={x.level} />
                  </span>
                  <span className={k.small}>{x.text}</span>
                  {x.show ? (
                    <Button size="sm" variant="ghost" icon="eye" onClick={tour}>
                      {x.show}
                    </Button>
                  ) : x.next && canDiary ? (
                    <DiaryButton title={x.next} why={x.text} label={x.next} />
                  ) : null}
                </li>
              ))}
            </ul>
            <p className={k.hint}>Relationship ranges follow the Shared cM Project 4.0 (Blaine Bettinger, 2020).</p>
          </>
        }
      />
      <NotConnected title="Reading your own DNA file: not connected">
        No DNA reader is switched on, so no file you add is opened, matched or stored for this purpose. Everything on this tab is a prepared
        example about a made-up family.
      </NotConnected>
    </div>
  );
}
