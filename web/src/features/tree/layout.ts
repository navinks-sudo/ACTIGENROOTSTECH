// Where every card of the family tree goes, for each way of showing it. Plain maths with no React, so it is tested on its own
// (web/test/treeLayout.test.ts). It only arranges the people and links the server sent; it never adds a person or a link.
import type { z } from 'zod';
import type { LinkOut, PersonOut, Sex } from '../../../../shared/contract/people.ts';

type Link = z.infer<typeof LinkOut>;
export type ViewId = 'pedigree' | 'portrait' | 'family' | 'descendants' | 'fan';

/** A card's size and the room between cards, in canvas pixels. */
export const CARD = { w: 220, h: 84 } as const;
export const GAP = { x: 28, y: 64, col: 72, row: 18, couple: 16 } as const;
/** Past this many cards the layout stops adding more: a very large tree stays quick, and the outer edge gets "show more" arrows. */
export const MAX_CARDS = 1500;

export interface Graph {
  people: Map<string, PersonOut>;
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
  partners: Map<string, string[]>;
  /** "parent:a>b" or "partner:a|b" (ids in order) for links still waiting for a yes. */
  suggested: Set<string>;
}

const yearOf = (s: string): number => {
  const m = /(\d{4})/.exec(s);
  return m ? Number(m[1]) : 9999;
};
const push = (m: Map<string, string[]>, k: string, v: string): void => {
  const list = m.get(k) ?? [];
  if (!list.includes(v)) list.push(v);
  m.set(k, list);
};
export const partnerKey = (a: string, b: string): string => `partner:${a < b ? `${a}|${b}` : `${b}|${a}`}`;

/** The family as lists of parents, children and partners. Links to someone not in the list, links to oneself and repeated links are dropped. */
export function buildGraph(people: readonly PersonOut[], links: readonly Link[]): Graph {
  const by = new Map(people.map((p) => [p.id, p]));
  const g: Graph = { people: by, parents: new Map(), children: new Map(), partners: new Map(), suggested: new Set() };
  for (const l of links) {
    if (l.fromId === l.toId || !by.has(l.fromId) || !by.has(l.toId)) continue;
    if (l.kind === 'parent') {
      push(g.parents, l.toId, l.fromId);
      push(g.children, l.fromId, l.toId);
      if (l.state === 'suggested') g.suggested.add(`parent:${l.fromId}>${l.toId}`);
    } else {
      push(g.partners, l.fromId, l.toId);
      push(g.partners, l.toId, l.fromId);
      if (l.state === 'suggested') g.suggested.add(partnerKey(l.fromId, l.toId));
    }
  }
  const born = (id: string): number => yearOf(by.get(id)?.born ?? '');
  for (const list of g.children.values())
    list.sort((a, b) => born(a) - born(b) || (by.get(a)?.name ?? '').localeCompare(by.get(b)?.name ?? ''));
  return g;
}

const sexOf = (g: Graph, id: string): Sex => g.people.get(id)?.sex ?? 'unknown';
/** The father's place and the mother's place. A parent whose sex is not recorded takes whichever place is free. More than two parents: the first two. */
export function parentSlots(g: Graph, id: string): [string | null, string | null] {
  const ps = (g.parents.get(id) ?? []).slice(0, 2);
  let father = ps.find((p) => sexOf(g, p) === 'male') ?? null;
  let mother = ps.find((p) => sexOf(g, p) === 'female' && p !== father) ?? null;
  for (const p of ps) {
    if (p === father || p === mother) continue;
    if (!father) father = p;
    else if (!mother) mother = p;
  }
  return [father, mother];
}

/** Partners, and anyone else they had a child with, in that order. */
export function spousesOf(g: Graph, id: string): string[] {
  const out = [...(g.partners.get(id) ?? [])];
  for (const k of g.children.get(id) ?? []) for (const p of g.parents.get(k) ?? []) if (p !== id && !out.includes(p)) out.push(p);
  return out;
}

/** How many generations of parents are known above someone (0: no parents). Guarded against a loop in the data. */
export function depthUp(g: Graph, id: string, seen: ReadonlySet<string> = new Set()): number {
  if (seen.has(id)) return 0;
  const next = new Set(seen).add(id);
  return Math.max(0, ...(g.parents.get(id) ?? []).map((p) => 1 + depthUp(g, p, next)));
}

/**
 * The person the tree starts with: the member's own choice when it is still here, otherwise the person with the most generations above them
 * (the youngest of those). Someone this role sees hidden is chosen only when nobody else is there.
 */
export function pickFocus(g: Graph, home: string | null): string | null {
  if (home && g.people.has(home)) return home;
  let best: string | null = null;
  let bestDepth = -1;
  let bestYear = -1;
  const open = [...g.people.values()].filter((p) => !p.masked).map((p) => p.id);
  for (const id of open.length ? open : g.people.keys()) {
    const d = depthUp(g, id);
    const born = yearOf(g.people.get(id)?.born ?? '');
    const year = born === 9999 ? -1 : born;
    if (d > bestDepth || (d === bestDepth && year > bestYear)) {
      best = id;
      bestDepth = d;
      bestYear = year;
    }
  }
  return best;
}

// ---- what a layout gives back

export interface Box {
  /** Unique on the canvas: the same person can be drawn twice (a cousin marriage). */
  key: string;
  id: string;
  x: number;
  y: number;
  /** 0 is the person in focus; 1 their parents (or children, going down), and so on. */
  gen: number;
  /** Drawn a second time; their own relatives are drawn the first time only. */
  repeat: boolean;
}
export interface Slot {
  key: string;
  /** The person this empty place belongs to. */
  of: string;
  role: 'father' | 'mother';
  x: number;
  y: number;
  gen: number;
}
export interface More {
  key: string;
  id: string;
  x: number;
  y: number;
  /** true: this branch is shown and the arrow folds it away. false: there is more, and the arrow shows it. */
  open: boolean;
}
export interface Line {
  key: string;
  d: string;
  kind: 'parent' | 'partner';
  suggested: boolean;
}
export interface Layout {
  boxes: Box[];
  slots: Slot[];
  mores: More[];
  lines: Line[];
  width: number;
  height: number;
}
export interface Options {
  gens: number;
  /** Per card key, how many more generations to show past it (0 folds the branch away). */
  depth: ReadonlyMap<string, number>;
  /** Draw "+ Add father" and "+ Add mother" places where a parent is missing. */
  slots: boolean;
}

/** Fits a list of boxes, slots and arrows to start at 0,0 and says how large the whole drawing is. */
function finish(boxes: Box[], slots: Slot[], mores: More[], lines: Line[], shiftX: number, shiftY: number): Layout {
  const all = [...boxes, ...slots];
  const minX = Math.min(0, ...all.map((b) => b.x));
  const minY = Math.min(0, ...all.map((b) => b.y));
  const dx = shiftX - minX;
  const dy = shiftY - minY;
  const move = <T extends { x: number; y: number }>(t: T): T => ({ ...t, x: t.x + dx, y: t.y + dy });
  const out = {
    boxes: boxes.map(move),
    slots: slots.map(move),
    mores: mores.map(move),
    lines: lines.map((l) => ({ ...l, d: shiftPath(l.d, dx, dy) })),
  };
  const right = Math.max(CARD.w, ...[...out.boxes, ...out.slots].map((b) => b.x + CARD.w));
  const bottom = Math.max(CARD.h, ...[...out.boxes, ...out.slots].map((b) => b.y + CARD.h));
  return { ...out, width: right + shiftX, height: bottom + shiftY };
}
/** Moves an M/L/H/V path. Only absolute commands are used here. */
function shiftPath(d: string, dx: number, dy: number): string {
  return d.replace(/([MLHV])\s*([-\d.]+)(?:[ ,]([-\d.]+))?/g, (_m, c: string, a: string, b: string | undefined) => {
    const x = Number(a);
    if (c === 'H') return `H${r(x + dx)}`;
    if (c === 'V') return `V${r(x + dy)}`;
    return `${c}${r(x + dx)} ${r(Number(b) + dy)}`;
  });
}
const r = (n: number): number => Math.round(n * 10) / 10;

// ---- ancestors: pedigree (sideways) and portrait (upwards)

interface ANode {
  key: string;
  id: string | null;
  role: 'father' | 'mother' | null;
  of: string | null;
  gen: number;
  pos: number;
  parentKeys: string[];
  repeat: boolean;
  more: boolean | null;
}

/** The ancestors of `focus` as a tidy tree: each generation in a column, parents centred on their child, nobody overlapping. */
export function ancestorTree(g: Graph, focus: string, o: Options): ANode[] {
  const nodes: ANode[] = [];
  let cursor = 0;
  const visit = (id: string, key: string, gen: number, left: number, path: ReadonlySet<string>): number => {
    const depth = o.depth.get(key) ?? left;
    const [father, mother] = parentSlots(g, id);
    const has = father !== null || mother !== null;
    const node: ANode = { key, id, role: null, of: null, gen, pos: 0, parentKeys: [], repeat: false, more: null };
    nodes.push(node);
    const pos: number[] = [];
    const opened = depth > 0 && nodes.length < MAX_CARDS;
    if (opened) {
      [father, mother].forEach((pid, i) => {
        const role = i === 0 ? 'father' : 'mother';
        const k = `${key}.${i}`;
        if (pid && path.has(pid)) {
          // A loop in the data: they are drawn once more but their parents are not followed again.
          nodes.push({ key: k, id: pid, role: null, of: null, gen: gen + 1, pos: cursor, parentKeys: [], repeat: true, more: null });
          node.parentKeys.push(k);
          pos.push(cursor++);
        } else if (pid) {
          node.parentKeys.push(k);
          pos.push(visit(pid, k, gen + 1, depth - 1, new Set(path).add(pid)));
        } else if (o.slots) {
          nodes.push({ key: k, id: null, role, of: id, gen: gen + 1, pos: cursor, parentKeys: [], repeat: false, more: null });
          node.parentKeys.push(k);
          pos.push(cursor++);
        }
      });
    }
    node.pos = pos.length ? ((pos[0] ?? 0) + (pos[pos.length - 1] ?? 0)) / 2 : cursor++;
    if (has) node.more = opened;
    return node.pos;
  };
  visit(focus, 'a', 0, Math.max(1, o.gens - 1), new Set([focus]));
  return nodes;
}

function ancestorLayout(g: Graph, focus: string, o: Options, upright: boolean): Layout {
  const nodes = ancestorTree(g, focus, o);
  const maxGen = Math.max(0, ...nodes.map((n) => n.gen));
  const at = (n: ANode): { x: number; y: number } =>
    upright
      ? { x: n.pos * (CARD.w + GAP.x), y: (maxGen - n.gen) * (CARD.h + GAP.y) }
      : { x: n.gen * (CARD.w + GAP.col), y: n.pos * (CARD.h + GAP.row) };
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const boxes: Box[] = [];
  const slots: Slot[] = [];
  const mores: More[] = [];
  const lines: Line[] = [];
  for (const n of nodes) {
    const p = at(n);
    if (n.id && !n.role) boxes.push({ key: n.key, id: n.id, x: p.x, y: p.y, gen: n.gen, repeat: n.repeat });
    else if (n.role && n.of) slots.push({ key: n.key, of: n.of, role: n.role, x: p.x, y: p.y, gen: n.gen });
    if (n.id && n.more !== null && !n.repeat)
      mores.push(
        upright
          ? { key: n.key, id: n.id, x: p.x + CARD.w / 2, y: p.y - 14, open: n.more }
          : { key: n.key, id: n.id, x: p.x + CARD.w + 14, y: p.y + CARD.h / 2, open: n.more },
      );
    for (const k of n.parentKeys) {
      const parent = byKey.get(k);
      if (!parent) continue;
      const q = at(parent);
      const suggested = !!(n.id && parent.id && g.suggested.has(`parent:${parent.id}>${n.id}`));
      const d = upright
        ? `M${p.x + CARD.w / 2} ${p.y}V${p.y - GAP.y / 2}H${q.x + CARD.w / 2}V${q.y + CARD.h}`
        : `M${p.x + CARD.w} ${p.y + CARD.h / 2}H${p.x + CARD.w + GAP.col / 2}V${q.y + CARD.h / 2}H${q.x}`;
      lines.push({ key: `${n.key}>${k}`, d, kind: 'parent', suggested });
    }
  }
  return finish(boxes, slots, mores, lines, 24, 24);
}

// ---- descendants (downwards)

interface Sub {
  width: number;
  boxes: Box[];
  mores: More[];
  lines: Line[];
}
const moveSub = (s: Sub, dx: number, dy = 0): Sub => ({
  width: s.width,
  boxes: s.boxes.map((b) => ({ ...b, x: b.x + dx, y: b.y + dy })),
  mores: s.mores.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy })),
  lines: s.lines.map((l) => ({ ...l, d: shiftPath(l.d, dx, dy) })),
});

/** One person with their partners in a row and, under each couple, their children; each child's own family under them. */
function descend(g: Graph, id: string, key: string, gen: number, left: number, o: Options, seen: Set<string>, count: { n: number }): Sub {
  const depth = o.depth.get(key) ?? left;
  seen.add(id);
  const spouses = spousesOf(g, id);
  // Spouses sit on alternate sides (first on the right, second on the left), so the first two couples have short lines.
  const right = spouses.filter((_s, i) => i % 2 === 0);
  const leftSide = spouses.filter((_s, i) => i % 2 === 1).reverse();
  const row = [...leftSide, id, ...right];
  const rowW = row.length * CARD.w + (row.length - 1) * GAP.couple;
  const kids = g.children.get(id) ?? [];
  const groupOf = (k: string): string | null => (g.parents.get(k) ?? []).find((p) => p !== id && spouses.includes(p)) ?? null;
  // Children in the order their other parent sits in the row, then those with no other parent known.
  const order = [...leftSide, null, ...right];
  const groups = order.map((s) => ({ s, kids: kids.filter((k) => groupOf(k) === s) })).filter((x) => x.kids.length > 0);
  const subs: { s: string | null; kid: string; k: string; sub: Sub }[] = [];
  const open = depth > 0 && count.n < MAX_CARDS;
  if (open)
    for (const grp of groups)
      for (const kid of grp.kids) {
        const k = `${key}.${kid}`;
        count.n += 1;
        subs.push({
          s: grp.s,
          kid,
          k,
          sub: seen.has(kid)
            ? { width: CARD.w, boxes: [{ key: k, id: kid, x: 0, y: 0, gen: gen + 1, repeat: true }], mores: [], lines: [] }
            : descend(g, kid, k, gen + 1, depth - 1, o, seen, count),
        });
      }
  const kidsW = subs.reduce((w, x) => w + x.sub.width, 0) + Math.max(0, subs.length - 1) * GAP.x;
  const width = Math.max(rowW, kidsW);
  const rowX = (width - rowW) / 2;
  const top = 0;
  const below = CARD.h + GAP.y;
  const boxes: Box[] = row.map((p, i) => ({
    key: p === id ? key : `${key}~${p}`,
    id: p,
    x: rowX + i * (CARD.w + GAP.couple),
    y: top,
    gen,
    repeat: p !== id && seen.has(p),
  }));
  for (const s of spouses) seen.add(s);
  const xOf = (p: string): number => boxes.find((b) => b.id === p)?.x ?? rowX;
  const lines: Line[] = [];
  for (const s of spouses) {
    const [a, b] = [xOf(id), xOf(s)].sort((m, n) => m - n);
    if (a === undefined || b === undefined) continue;
    lines.push({
      key: `${key}=${s}`,
      d: `M${a + CARD.w} ${top + CARD.h / 2}H${b}`,
      kind: 'partner',
      suggested: g.suggested.has(partnerKey(id, s)),
    });
  }
  const mores: More[] = [];
  let x = (width - kidsW) / 2;
  const out: Sub = { width, boxes, mores, lines };
  for (const { s, kid, k, sub } of subs) {
    const placed = moveSub(sub, x, below);
    out.boxes.push(...placed.boxes);
    out.mores.push(...placed.mores);
    out.lines.push(...placed.lines);
    // The line starts under the middle of the couple, or under the person when the other parent is not known.
    const from = s ? (xOf(id) + xOf(s)) / 2 + CARD.w / 2 : xOf(id) + CARD.w / 2;
    const fromY = s ? top + CARD.h / 2 : top + CARD.h;
    const kx = (placed.boxes.find((b) => b.key === k)?.x ?? x) + CARD.w / 2;
    lines.push({
      key: `${key}>${kid}`,
      d: `M${from} ${fromY}V${top + CARD.h + GAP.y / 2}H${kx}V${below}`,
      kind: 'parent',
      suggested: g.suggested.has(`parent:${id}>${kid}`),
    });
    x += sub.width + GAP.x;
  }
  if (kids.length > 0) mores.push({ key, id, x: xOf(id) + CARD.w / 2, y: top + CARD.h + 14, open });
  return out;
}

function descendantLayout(g: Graph, focus: string, o: Options): Layout {
  const s = descend(g, focus, 'd', 0, Math.max(1, o.gens - 1), o, new Set(), { n: 0 });
  return finish(s.boxes, [], s.mores, s.lines, 24, 24);
}

// ---- family: parents above, the person with partners, children below

function familyLayout(g: Graph, focus: string, o: Options): Layout {
  const s = descend(g, focus, 'd', 0, 1, { ...o, depth: new Map() }, new Set(), { n: 0 });
  // Every box one row down, to make room for the parents.
  const down = CARD.h + GAP.y;
  const base = moveSub(s, 0, down);
  const boxes = base.boxes.map((b) => ({ ...b, gen: b.gen === 0 ? 0 : -b.gen }));
  const slots: Slot[] = [];
  const lines = [...base.lines];
  // Above the person and each partner: their two parents (or empty places for them), pushed apart where two pairs would overlap.
  const pairs = boxes
    .filter((b) => b.y === down)
    .map((b) => ({ b, ps: parentSlots(g, b.id), x: b.x + CARD.w / 2 - (CARD.w + GAP.couple / 2) }));
  let edge = -Infinity;
  for (const pair of pairs) {
    const want = pair.ps.some((p) => p !== null) || (o.slots && pair.b.id === focus);
    if (!want) continue;
    pair.x = Math.max(pair.x, edge);
    edge = pair.x + 2 * CARD.w + GAP.couple + GAP.x;
    pair.ps.forEach((pid, i) => {
      const px = pair.x + i * (CARD.w + GAP.couple);
      const key = `p.${pair.b.key}.${i}`;
      if (pid) boxes.push({ key, id: pid, x: px, y: 0, gen: 1, repeat: boxes.some((x) => x.id === pid) });
      else if (o.slots && pair.b.id === focus) slots.push({ key, of: pair.b.id, role: i === 0 ? 'father' : 'mother', x: px, y: 0, gen: 1 });
      else return;
      lines.push({
        key: `${key}>${pair.b.key}`,
        d: `M${px + CARD.w / 2} ${CARD.h}V${CARD.h + GAP.y / 2}H${pair.b.x + CARD.w / 2}V${down}`,
        kind: 'parent',
        suggested: !!pid && g.suggested.has(`parent:${pid}>${pair.b.id}`),
      });
    });
  }
  return finish(boxes, slots, [], lines, 24, 24);
}

/** The layout for one view. Fan charts are drawn by fanSegments instead. */
export function layoutFor(view: Exclude<ViewId, 'fan'>, g: Graph, focus: string, o: Options): Layout {
  if (!g.people.has(focus)) return { boxes: [], slots: [], mores: [], lines: [], width: 0, height: 0 };
  if (view === 'pedigree') return ancestorLayout(g, focus, o, false);
  if (view === 'portrait') return ancestorLayout(g, focus, o, true);
  if (view === 'descendants') return descendantLayout(g, focus, o);
  return familyLayout(g, focus, o);
}

// ---- fan chart

export interface Segment {
  key: string;
  id: string | null;
  /** For an empty place: the child it belongs to and which parent is missing. */
  of: string | null;
  role: 'father' | 'mother' | null;
  gen: number;
  /** Angles in radians: π is the left end of the half circle, 2π the right end, through the top. */
  a0: number;
  a1: number;
  r0: number;
  r1: number;
  /** 0 or 1 in the parents' ring; 0 to 3 (one per grandparent) further out. */
  branch: number;
}
export const FAN = { inner: 96, ring: 86 } as const;

/** The ancestors as rings of a half circle. Each person takes half of their child's arc: father on the left half, mother on the right. */
export function fanSegments(g: Graph, focus: string, o: Options): Segment[] {
  if (!g.people.has(focus)) return [];
  const out: Segment[] = [
    { key: 'f', id: focus, of: null, role: null, gen: 0, a0: Math.PI, a1: 2 * Math.PI, r0: 0, r1: FAN.inner, branch: 0 },
  ];
  const walk = (id: string, gen: number, k: number, path: ReadonlySet<string>): void => {
    if (gen >= o.gens - 1 || out.length >= MAX_CARDS) return;
    const [father, mother] = parentSlots(g, id);
    [father, mother].forEach((pid, i) => {
      const ng = gen + 1;
      const nk = k * 2 + i;
      const span = Math.PI / 2 ** ng;
      const a0 = Math.PI + nk * span;
      const r0 = FAN.inner + gen * FAN.ring;
      const seg: Segment = {
        key: `f.${ng}.${nk}`,
        id: pid,
        of: pid ? null : id,
        role: pid ? null : i === 0 ? 'father' : 'mother',
        gen: ng,
        a0,
        a1: a0 + span,
        r0,
        r1: r0 + FAN.ring,
        branch: ng === 1 ? nk : Math.floor(nk / 2 ** (ng - 2)),
      };
      if (pid || o.slots) out.push(seg);
      if (pid && !path.has(pid)) walk(pid, ng, nk, new Set(path).add(pid));
    });
  };
  walk(focus, 0, 0, new Set([focus]));
  return out;
}
const pt = (cx: number, cy: number, rad: number, a: number): string => `${r(cx + rad * Math.cos(a))} ${r(cy + rad * Math.sin(a))}`;
/** The SVG outline of one ring piece around the centre cx, cy. */
export function segmentPath(s: Segment, cx: number, cy: number): string {
  const big = s.a1 - s.a0 > Math.PI ? 1 : 0;
  if (s.r0 === 0) return `M${pt(cx, cy, s.r1, s.a0)}A${s.r1} ${s.r1} 0 ${big} 1 ${pt(cx, cy, s.r1, s.a1)}Z`;
  return `M${pt(cx, cy, s.r1, s.a0)}A${s.r1} ${s.r1} 0 ${big} 1 ${pt(cx, cy, s.r1, s.a1)}L${pt(cx, cy, s.r0, s.a1)}A${s.r0} ${s.r0} 0 ${big} 0 ${pt(cx, cy, s.r0, s.a0)}Z`;
}
/** The middle of a ring piece, for its label and for moving with the arrow keys. */
export function segmentCentre(s: Segment, cx: number, cy: number): { x: number; y: number } {
  const a = (s.a0 + s.a1) / 2;
  const rad = s.r0 === 0 ? s.r1 * 0.45 : (s.r0 + s.r1) / 2;
  return { x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) };
}

// ---- moving around

export type Dir = 'left' | 'right' | 'up' | 'down';
/** The nearest point in a direction from `from`, preferring points straight along that direction. Null at the edge. */
export function nearest<T extends { x: number; y: number }>(from: { x: number; y: number }, dir: Dir, points: readonly T[]): T | null {
  let best: T | null = null;
  let score = Infinity;
  for (const p of points) {
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 1) continue;
    const s = along + across * 2;
    if (s < score) {
      score = s;
      best = p;
    }
  }
  return best;
}

/** Only what lies inside the visible part of the canvas (with a margin), so a tree of hundreds stays quick. */
export function inView<T extends { x: number; y: number }>(
  items: readonly T[],
  view: { x: number; y: number; w: number; h: number },
  margin = CARD.w,
): T[] {
  return items.filter(
    (b) =>
      b.x + CARD.w >= view.x - margin &&
      b.x <= view.x + view.w + margin &&
      b.y + CARD.h >= view.y - margin &&
      b.y <= view.y + view.h + margin,
  );
}
