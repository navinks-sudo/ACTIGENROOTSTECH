import { useMemo, type ReactNode } from 'react';
import { people, type PersonOut } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { ErrorState, useData } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import t from './FamilyTree.module.css';

const ROW = 132;
const NODE_H = 64;
const PAD = 8;
const yearOf = (p: PersonOut): number => Number.parseInt(p.born, 10) || 9999;
const years = (p: PersonOut): string => (p.masked ? 'May be alive' : [p.born, p.died].filter(Boolean).join(' \u2013 '));

interface Edge {
  from: string;
  to: string;
  kind: 'parent' | 'partner';
  suggested: boolean;
}
interface Placed {
  p: PersonOut;
  gen: number;
  x: number;
}

/** Puts every person in a row by generation (parents above children, partners side by side) and spaces each row evenly. */
function place(list: readonly PersonOut[], edges: readonly Edge[]): { nodes: Placed[]; rows: number; widest: number } {
  const gen = new Map(list.map((p) => [p.id, 0]));
  for (let pass = 0; pass < list.length + 1; pass++) {
    let moved = false;
    for (const e of edges) {
      const a = gen.get(e.from);
      const b = gen.get(e.to);
      if (a === undefined || b === undefined) continue;
      if (e.kind === 'parent' && b < a + 1) {
        gen.set(e.to, a + 1);
        moved = true;
      }
      if (e.kind === 'partner' && a !== b) {
        gen.set(e.from, Math.max(a, b));
        gen.set(e.to, Math.max(a, b));
        moved = true;
      }
    }
    if (!moved) break;
  }
  const rows = Math.max(0, ...gen.values()) + 1;
  const x = new Map<string, number>();
  const nodes: Placed[] = [];
  let widest = 1;
  for (let g = 0; g < rows; g++) {
    const here = list.filter((p) => gen.get(p.id) === g);
    const key = (p: PersonOut): number => {
      const ups = edges.filter((e) => e.kind === 'parent' && e.to === p.id).map((e) => x.get(e.from) ?? 0.5);
      return ups.length ? ups.reduce((s, v) => s + v, 0) / ups.length : 0.5;
    };
    here.sort((a, b) => key(a) - key(b) || yearOf(a) - yearOf(b) || a.name.localeCompare(b.name));
    widest = Math.max(widest, here.length);
    here.forEach((p, i) => {
      const at = (i + 0.5) / here.length;
      x.set(p.id, at);
      nodes.push({ p, gen: g, x: at });
    });
  }
  return { nodes, rows, widest };
}

/** The family as a drawn tree, from the real people and links. Dashed lines are suggestions waiting for you. */
export function FamilyTree(): ReactNode {
  const q = useData(() => call(people.tree, undefined), 'family-tree-diagram');
  const laid = useMemo(() => {
    const d = q.data;
    if (!d) return null;
    const edges: Edge[] = d.links.map((l) => ({ from: l.fromId, to: l.toId, kind: l.kind, suggested: l.state === 'suggested' }));
    return { ...place(d.people, edges), edges };
  }, [q.data]);
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!laid) return <p aria-busy="true">Drawing the tree…</p>;
  if (!laid.nodes.length) return <p>No people yet. Add a person to start the tree.</p>;
  const at = new Map(laid.nodes.map((n) => [n.p.id, n]));
  const height = laid.rows * ROW;
  return (
    <div className={t.wrap}>
      <p className={t.hint}>
        Press a person to open their page. <Chip tone="amber">Dashed lines</Chip> are suggestions waiting for you. Rows are generations,
        oldest at the top.
      </p>
      <div className={t.scroll} role="group" aria-label="Family tree diagram">
        <div className={t.canvas} style={cssVars({ '--h': `${height}px`, '--min': `${laid.widest * 150}px` })}>
          <svg className={t.lines} aria-hidden="true" focusable="false">
            {laid.edges.map((e) => {
              const a = at.get(e.from);
              const b = at.get(e.to);
              if (!a || !b) return null;
              const partner = e.kind === 'partner';
              return (
                <line
                  key={`${e.kind}-${e.from}-${e.to}`}
                  x1={`${a.x * 100}%`}
                  y1={a.gen * ROW + PAD + (partner ? NODE_H / 2 : NODE_H)}
                  x2={`${b.x * 100}%`}
                  y2={b.gen * ROW + PAD + (partner ? NODE_H / 2 : 0)}
                  className={partner ? t.partner : t.parent}
                  strokeDasharray={e.suggested ? '5 4' : undefined}
                />
              );
            })}
          </svg>
          {laid.nodes.map((n) => (
            <Link
              key={n.p.id}
              to={`/app/people/${n.p.id}`}
              className={t.node}
              style={cssVars({ '--x': `${n.x * 100}%`, '--y': `${n.gen * ROW}px` })}
            >
              <b>{n.p.name}</b>
              <span>{years(n.p)}</span>
            </Link>
          ))}
        </div>
      </div>
      <NotConnected title="Voice to tree: not connected">
        Talking or typing about your family and getting suggested branches needs the reading engine, which is not switched on. Add people on
        their own page for now.
      </NotConnected>
    </div>
  );
}
