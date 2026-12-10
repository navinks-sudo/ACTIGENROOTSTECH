// Reads the Studio feature boards (S12) and the role-view boards (S13) from the stored canvas boards and writes the sample content
// they show (words, small pictures, example numbers) as typed data for the "-studio" pages. Run: node scripts/make-studio-samples.ts
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import type { Block, FeatureSample, Pic, Section, StepLine, Tone } from '../web/src/features/studio/feature/sample.ts';

type El = { t: string; a?: Record<string, string>; c?: unknown[] };
const root = resolve(import.meta.dirname, '..');
const canvas = join(root, 'server', 'src', 'seed', 'canvas');
const out = join(root, 'web', 'src', 'features', 'studio', 'feature');

const isEl = (n: unknown): n is El => typeof n === 'object' && n !== null && 't' in n && typeof n.t === 'string';
const cls = (n: El): string[] => (n.a?.class ?? '').split(/\s+/).filter(Boolean);
const has = (n: El, c: string): boolean => cls(n).includes(c);
const kids = (n: unknown): unknown[] => (isEl(n) ? (n.c ?? []) : []);
const elKids = (n: unknown): El[] => kids(n).filter(isEl);
const text = (n: unknown): string =>
  (typeof n === 'string'
    ? n
    : isEl(n) && (n.t === 'i' || has(n, 'avatar') || has(n, 'tg') || n.t === 'svg')
      ? ''
      : kids(n).map(text).join(' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
const styleOf = (n: El, prop: string): string => {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]*(?:\\([^)]*\\)[^;]*)*)`).exec(n.a?.style ?? '');
  return m?.[1]?.trim() ?? '';
};
const toneOf = (n: El): Tone =>
  has(n, 'ok')
    ? 'ok'
    : has(n, 'warn')
      ? 'warn'
      : has(n, 'bad') || has(n, 'err') || has(n, 'red')
        ? 'bad'
        : has(n, 'info') || has(n, 'blue')
          ? 'info'
          : 'plain';
const find = (n: unknown, f: (e: El) => boolean, into: El[] = []): El[] => {
  if (isEl(n)) {
    if (f(n)) into.push(n);
    for (const c of n.c ?? []) find(c, f, into);
  }
  return into;
};

const picOf = (wrap: El, overlay = ''): Pic => {
  const img = find(wrap, (e) => e.t === 'img')[0];
  return {
    src: img?.a?.src ?? '',
    pos: img ? styleOf(img, 'object-position') : '',
    filter: styleOf(wrap, 'filter'),
    overlay,
  };
};

function compare(n: El): Block {
  const parts = elKids(n);
  const wraps = parts.filter((p) => p.t === 'div' && find(p, (e) => e.t === 'img').length > 0);
  const stain = parts.find((p) => p.t === 'div' && find(p, (e) => e.t === 'img').length === 0 && /gradient/.test(p.a?.style ?? ''));
  const labels = parts.filter((p) => has(p, 'lab')).map(text);
  const before = wraps[0] ? picOf(wraps[0], stain ? styleOf(stain, 'background') : '') : { src: '', pos: '', filter: '', overlay: '' };
  const after = wraps[1] ? picOf(wraps[1]) : before;
  return { t: 'compare', before, after, beforeLabel: labels[0] ?? 'Before', afterLabel: labels[1] ?? 'After' };
}

/** Turns one part of a board into the blocks the page draws. `off` is true inside a block the design shows greyed out for this role. */
function blocks(n: unknown, off: boolean): Block[] {
  if (typeof n === 'string') return n.trim() ? [{ t: 'text', text: n.trim(), small: false, strong: false }] : [];
  if (!isEl(n)) return [];
  const dis = off || has(n, 'dis');
  if (n.t === 'svg' || has(n, 'hd') || has(n, 'lab') || has(n, 'rl') || has(n, 'pc')) return [];
  if (has(n, 'cmp')) return [compare(n)];
  if (has(n, 'seg')) {
    const o = elKids(n);
    return [
      {
        t: 'seg',
        options: o.map(text),
        on: Math.max(
          0,
          o.findIndex((x) => has(x, 'on')),
        ),
        off: dis,
      },
    ];
  }
  const chips = elKids(n).filter((x) => has(x, 'chipf'));
  if (chips.length >= 2 && chips.length === elKids(n).length)
    return [{ t: 'chips', options: chips.map(text), on: chips.flatMap((c, i) => (has(c, 'on') ? [i] : [])), off: dis }];
  if (has(n, 'fld'))
    return [
      { t: 'select', label: text(elKids(n).find((x) => x.t === 'label')), value: text(elKids(n).find((x) => has(x, 'inp'))), off: dis },
    ];
  if (has(n, 'kv')) {
    const s = elKids(n);
    const tag = s[2];
    return [{ t: 'kv', label: text(s[0]), value: text(s[1]), tag: tag ? text(tag) : '', tone: tag ? toneOf(tag) : 'plain' }];
  }
  if (has(n, 'rsn')) return [{ t: 'note', text: text(n), tone: 'plain' }];
  if (has(n, 'ban')) return [{ t: 'note', text: text(n), tone: toneOf(n) }];
  if (n.t === 'img') return [{ t: 'image', pic: { src: n.a?.src ?? '', pos: styleOf(n, 'object-position'), filter: '', overlay: '' } }];
  if (n.t === 'a' || has(n, 'btn')) return [{ t: 'button', label: text(n), primary: has(n, 'p'), off: dis || has(n, 'dis') }];
  const e = elKids(n);
  const first = e[0];
  if (first && has(first, 'tg') && e.length === 2) return [{ t: 'toggle', label: text(e[1]), on: has(first, 'on'), off: dis }];
  if (has(n, 'sl'))
    return [{ t: 'slider', label: '', mode: '', value: '', pct: Number.parseFloat(styleOf(e[0] ?? n, 'width')) || 0, off: dis }];
  if (has(n, 'badge') || has(n, 'chipf')) return [{ t: 'text', text: text(n), small: true, strong: false, tone: toneOf(n), badge: true }];
  const res: Block[] = [];
  const list = kids(n);
  if (list.every((x) => typeof x === 'string'))
    return [{ t: 'text', text: text(n), small: has(n, 'xs'), strong: has(n, 'b') || has(n, 'h5'), head: has(n, 'h5') }];
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    const next = list[i + 1];
    if (isEl(c) && isEl(next) && has(next, 'sl') && c.t === 'div' && has(c, 'row')) {
      const parts = elKids(c);
      res.push({
        t: 'slider',
        label: text(parts.find((x) => has(x, 'b'))),
        mode: text(parts.find((x) => has(x, 'badge'))),
        value: text(parts.find((x) => has(x, 'num'))),
        pct: Number.parseFloat(styleOf(elKids(next)[0] ?? next, 'width')) || 0,
        off: dis,
      });
      i++;
      continue;
    }
    res.push(...blocks(c, dis));
  }
  // a label row followed by a slider track is one slider; any other row or column keeps its shape as a group
  if (res.length && (has(n, 'row') || has(n, 'col') || has(n, 'wrap')))
    return [{ t: 'group', row: has(n, 'row'), wrap: has(n, 'wrap'), kids: res }];
  return res;
}

/** Removes the card's own title (and a header row that holds only it). */
const dropTitle = (bs: Block[], title: string): Block[] =>
  bs.filter((x) => !(x.t === 'text' && x.text === title) && !(x.t === 'group' && x.kids.every((k) => k.t === 'text' && k.text === title)));
const cards = (main: unknown[]): { title: string; node: El }[] => {
  const found: { title: string; node: El }[] = [];
  const walk = (n: unknown, inCard: boolean): void => {
    if (!isEl(n)) return;
    const card = n.t === 'div' && has(n, 'card') && !inCard;
    if (card) {
      const h = find(n, (e) => has(e, 'h5'))[0];
      found.push({ title: h ? text(h) : '', node: n });
    }
    for (const c of n.c ?? []) walk(c, inCard || card);
  };
  main.forEach((m) => walk(m, false));
  return found;
};

function scoresOf(card: El): FeatureSample['scores'] {
  const t = find(card, (e) => e.t === 'table')[0];
  if (!t) return null;
  const head = find(t, (e) => e.t === 'th').map(text);
  const rows = find(t, (e) => e.t === 'tr')
    .filter((r) => find(r, (e) => e.t === 'td').length > 0)
    .map((r) => {
      const tds = find(r, (e) => e.t === 'td');
      const tag = tds.map((d) => find(d, (e) => has(e, 'badge'))[0]).find(Boolean);
      return {
        cells: tds.filter((d) => !find(d, (e) => has(e, 'badge')).length).map(text),
        tag: tag ? text(tag) : '',
        tone: tag ? toneOf(tag) : ('plain' as const),
      };
    });
  const note = text(find(card, (e) => has(e, 'xs') && has(e, 'mut') && e.t === 'span').at(-1));
  return { head: head.filter(Boolean), rows, note };
}
function stepsOf(card: El): StepLine[] {
  return elKids(card)
    .filter((r) => has(r, 'row'))
    .flatMap((r) => {
      const s = elKids(r);
      const label = s.find((x) => has(x, 'b'));
      if (!label || s.some((x) => has(x, 'h5'))) return [];
      const icon = find(r, (e) => e.t === 'path')[0];
      const warn = find(r, (e) => e.t === 'circle').length > 0 || /M12 [0-9]/.test(icon?.a?.d ?? 'x');
      return [
        {
          label: text(label),
          detail: text(s.find((x) => has(x, 'sp') && !has(x, 'b'))),
          secs: text(s.find((x) => has(x, 'num'))),
          state: warn ? ('warn' as const) : ('done' as const),
        },
      ];
    });
}

function sampleOf(file: string): FeatureSample | null {
  const b = z.object({ main: z.array(z.unknown()) }).parse(JSON.parse(gunzipSync(readFileSync(join(canvas, file))).toString('utf8')));
  const series = file.slice(0, 3);
  const no = Number(/-(\d+)\.json/.exec(file)?.[1]);
  const mainEl = b.main.filter(isEl);
  const h1 = find({ t: 'div', c: b.main }, (e) => e.t === 'h1')[0];
  const sub = find({ t: 'div', c: b.main }, (e) => has(e, 'sub'))[0];
  const chip = find({ t: 'div', c: b.main }, (e) => has(e, 'chipf'))[0];
  const note = find({ t: 'div', c: b.main }, (e) => has(e, 'mono') && has(e, 'xs') && /^Build note/.test(text(e)))[0];
  const cs = cards(mainEl);
  const section = (c: { title: string; node: El }): Section => ({
    title: c.title,
    blocks: dropTitle(
      elKids(c.node).flatMap((k) => blocks(k, false)),
      c.title,
    ),
  });
  const pick = (t: string): { title: string; node: El } | undefined => cs.find((c) => c.title === t);
  const settings = pick('Settings');
  const item =
    series === 'S12'
      ? pick('Item')
      : cs.find((c) => elKids(c.node).some((k) => find(k, (e) => has(e, 'rl')).length > 0 && find(k, (e) => has(e, 'pc')).length > 0));
  const more = cs
    .filter(
      (c) => c !== item && c !== settings && !['Scores', 'Steps', 'Who can do what', 'Recorded, private and checked'].includes(c.title),
    )
    .map(section);
  const viewRow =
    series === 'S13'
      ? find(
          { t: 'div', c: b.main },
          (e) => has(e, 'row') && find(e, (x) => has(x, 'rl')).length >= 3 && find(e, (x) => has(x, 'avatar')).length > 0,
        )[0]
      : undefined;
  const labels = viewRow ? find(viewRow, (e) => has(e, 'rl')).map(text) : [];
  // on a role view the first card opens with the role and a banner; those are drawn from the live role table instead
  const roleHead = series === 'S13' && item ? elKids(item.node).find((k) => find(k, (e) => has(e, 'rl')).length > 0) : undefined;
  const roleBan = series === 'S13' && item ? elKids(item.node).find((k) => has(k, 'ban')) : undefined;
  const itemBlocks = item
    ? elKids(item.node)
        .filter((k) => k !== roleHead && k !== roleBan)
        .flatMap((k) => blocks(k, false))
    : [];
  return {
    no,
    title: text(h1),
    sub: text(sub),
    module: chip ? text(chip) : '',
    buildNote: note ? text(note) : '',
    item: dropTitle(itemBlocks, 'Item'),
    more,
    settings: settings ? section(settings).blocks : [],
    scores: pick('Scores') ? scoresOf(pick('Scores')?.node ?? { t: 'div' }) : null,
    steps: pick('Steps') ? stepsOf(pick('Steps')?.node ?? { t: 'div' }) : [],
    roleView: roleHead
      ? {
          role: text(find(roleHead, (e) => has(e, 'rl'))[0]),
          level: text(find(roleHead, (e) => has(e, 'pc'))[0]),
          label: text(find(roleHead, (e) => has(e, 'xs') && has(e, 'mut'))[0]),
          banner: roleBan ? text(roleBan) : '',
          tone: roleBan ? toneOf(roleBan) : 'plain',
        }
      : null,
    viewing: viewRow
      ? {
          labels,
          on: Math.max(
            0,
            find(viewRow, (e) => has(e, 'rl')).findIndex((e) => has(e, 'on')),
          ),
          note: text(find(viewRow, (e) => has(e, 'row') && has(e, 'xs'))[0]).replace(/\s*The \w+ view is on the main frame S\d+-\d+\./, ''),
        }
      : null,
  };
}

for (const series of ['S12', 'S13']) {
  const data: Record<number, FeatureSample> = {};
  for (const f of readdirSync(canvas).filter((x) => x.startsWith(`${series}-`))) {
    const s = sampleOf(f);
    if (s) data[s.no] = s;
  }
  const body = `// Made by scripts/make-studio-samples.ts from the design boards. Do not edit by hand.\n// Sample words and pictures for the ${series} pages. Every number in it is an example.\nimport type { FeatureSample } from './sample.ts';\n\nexport const ${series}: Record<number, FeatureSample> = ${JSON.stringify(data, (k, v: unknown) => (k === 'head' && v === false ? undefined : v))};\n`;
  writeFileSync(join(out, `samples${series.slice(1)}.ts`), body);
  if (series === 'S13') {
    const views = Object.fromEntries(Object.values(data).map((d) => [d.no, d.roleView?.role.toLowerCase() ?? '']));
    writeFileSync(
      join(out, 'roleViews.ts'),
      `// Made by scripts/make-studio-samples.ts. Which role view page exists for which feature.\nexport const ROLE_VIEWS: Record<number, string> = ${JSON.stringify(views)};\n`,
    );
  }
  console.log(`${series}: ${Object.keys(data).length} pages, ${Math.round(body.length / 1024)} KB`);
}
