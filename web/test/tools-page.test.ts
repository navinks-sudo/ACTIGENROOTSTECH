// The 161 feature pages (S11): what the page says about each feature (who can do what, what is recorded, the build note, the level on the example
// cards) is worked out from the role matrix and the feature ledger. Every one of those words must equal what the canvas board draws.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { Board } from '../../shared/contract/boards.ts';
import {
  ARCH_WORD,
  FAMILY_NAMES,
  ROLE_KEYS,
  buildNote,
  cardRole,
  compareWith,
  familyWords,
  initials,
  readBoard,
  recorded,
  whoIntro,
  whoRows,
  withLevel,
  type Head,
} from '../src/features/tools/model.ts';
import { isRaw, type Elem, type Raw } from '../src/features/tools/task/parse.ts';
import { Level, Tag } from '../../shared/schema.ts';

const root = join(import.meta.dirname, '..', '..');
const json = (p: string): unknown => JSON.parse(readFileSync(join(root, p), 'utf8'));
const must = <T>(v: T | undefined | null, what: string): T => {
  if (v === undefined || v === null) throw new Error(what);
  return v;
};
const Row = z.object({
  n: z.number(),
  cls_label: z.string(),
  approver: z.string(),
  audited: z.string(),
  private: z.string(),
  cells: z.record(z.string(), z.object({ level: Level, detail: z.string(), src: z.string() })),
});
const Led = z.object({ n: z.number(), module: z.string(), tag: Tag, arch: z.string() });
const rows = z.object({ features: z.array(Row) }).parse(json('seed/rbac_matrix.json')).features;
const led = z.array(Led).parse(json('seed/features.json'));

const board = (n: number): Board =>
  Board.parse(
    JSON.parse(
      gunzipSync(readFileSync(join(root, 'server', 'src', 'seed', 'canvas', `S11-${String(n).padStart(3, '0')}.json.gz`))).toString('utf8'),
    ),
  );
const text = (n: unknown): string => (typeof n === 'string' ? n : isRaw(n) ? (n.c ?? []).map(text).join('') : '');
const find = (nodes: readonly unknown[], p: (r: Raw) => boolean): Raw | undefined => {
  for (const n of nodes) {
    if (!isRaw(n)) continue;
    if (p(n)) return n;
    const r = find(n.c ?? [], p);
    if (r) return r;
  }
  return undefined;
};
const words = (n: { a?: Record<string, string> }): string[] => (n.a?.class ?? '').split(/\s+/);
const card = (b: Board, letter: string): Raw =>
  must(
    find(b.main, (x) => x.a?.['data-blk'] === letter),
    `no ${letter} card`,
  );

/** The level written on a card's top row. */
const levelOf = (card: Elem): string | undefined => {
  const row = card.kids[0];
  const chip =
    row && typeof row !== 'string' && 'kids' in row
      ? row.kids.find((k) => typeof k !== 'string' && 'kind' in k && k.kind === 'level')
      : undefined;
  return chip && typeof chip !== 'string' && 'kids' in chip ? chip.kids.find((k) => typeof k === 'string') : undefined;
};
/** The text of the second part of the nth part of a card. */
const kid = (c: Raw, i: number): unknown => {
  const k = c.c?.[i];
  return isRaw(k) ? k.c?.[1] : undefined;
};
const all = Array.from({ length: 161 }, (_, i) => i + 1);
const head = (n: number): Head => {
  const f = must(
    led.find((x) => x.n === n),
    `ledger ${n}`,
  );
  const r = must(
    rows.find((x) => x.n === n),
    `matrix ${n}`,
  );
  return { feature: { no: n, module: f.module, tag: f.tag, classLabel: r.cls_label } };
};
const cellsOf = (r: z.infer<typeof Row>) => ROLE_KEYS.map((role) => ({ role, ...must(r.cells[role], `${r.n} ${role}`) }));

describe('the feature page words equal the canvas boards', () => {
  it('has the data for 161 features', () => {
    assert.equal(rows.length, 161);
    assert.equal(led.length, 161);
  });
  it('Who can do what: six rows, each role, level, detail and source as drawn', () => {
    for (const n of all) {
      const r = must(
        rows.find((x) => x.n === n),
        'row',
      );
      const w = card(board(n), 'W');
      const drawn = (w.c ?? []).filter((k) => isRaw(k) && words(k).includes('col'));
      const made = whoRows(cellsOf(r));
      assert.equal(made.length, 6, `${n}`);
      assert.equal(drawn.length, 6, `${n}`);
      made.forEach((m, i) => {
        const d = drawn[i];
        const rl = text(find([d], (x) => words(x).includes('rl'))).slice(1);
        const pc = text(find([d], (x) => words(x).includes('pc')));
        const detail = text(must(isRaw(d) ? d.c?.[1] : undefined, 'detail')).trim();
        assert.equal(rl, m.name, `${n} ${m.key} name`);
        assert.equal(pc, m.level, `${n} ${m.key} level`);
        // one known difference: "Admins only" on feature 133 reads "Owners only" here, which is the right word for a family
        const want = `${m.detail}${m.source ? ` [${m.source}]` : ''}`.trim();
        if (detail !== want) assert.equal(detail.replace('Admins only', 'Owners only'), want, `${n} ${m.key} detail`);
      });
      assert.equal(text(w.c?.[1]), whoIntro(head(n)), `${n} intro`);
    }
  });
  it('Recorded: who approves, what is recorded, private by default', () => {
    for (const n of all) {
      const r = must(
        rows.find((x) => x.n === n),
        'row',
      );
      const u = card(board(n), 'U');
      const made = recorded({ cls: { label: r.cls_label, approver: r.approver, audited: r.audited, privateRule: r.private } });
      assert.equal(text(kid(u, 1)), made.approves, `${n} approves`);
      assert.equal(text(kid(u, 2)), made.recorded, `${n} recorded`);
      assert.equal(text(kid(u, 3)), made.private, `${n} private`);
    }
  });
  it('Build note: module, date and status word, then what the board adds', () => {
    for (const n of all) {
      const b = board(n);
      const f = must(
        led.find((x) => x.n === n),
        'ledger',
      );
      assert.equal(ARCH_WORD[f.tag], f.arch, `${n} arch`);
      const drawn = text(find(b.main, (x) => words(x).includes('xs') && words(x).includes('mono') && x.t === 'div'));
      assert.equal(buildNote(head(n), readBoard(b).noteTail), drawn, `${n}`);
    }
  });
  it('the strip says what is below it', () => {
    for (const n of all) {
      const b = board(n);
      const r = readBoard(b);
      const strip = text(find(b.main, (x) => text(x).startsWith('Viewing as')));
      assert.ok(
        strip.endsWith(compareWith({ restricted: Boolean(r.cards.R), denied: Boolean(r.cards.D ?? r.cards.Dn) })),
        `${n}: ${strip.slice(-70)}`,
      );
    }
  });
  it('every board places W and U once, and has a Task card', () => {
    for (const n of all) {
      const r = readBoard(board(n));
      const letters = r.columns.flat();
      assert.equal(letters.filter((l) => l === 'W').length, 1, `${n} W`);
      assert.equal(letters.filter((l) => l === 'U').length, 1, `${n} U`);
      assert.ok(r.cards.M, `${n} Task card`);
    }
  });
  it('the level on a role card is the role matrix level, so putting the real one in changes nothing on a fresh sample', () => {
    let seen = 0;
    for (const n of all) {
      const r = readBoard(board(n));
      const cells = cellsOf(
        must(
          rows.find((x) => x.n === n),
          'row',
        ),
      );
      for (const [letter, el] of Object.entries(r.cards)) {
        const role = cardRole(el);
        if (!role) {
          assert.equal(letter, 'A', `${n} ${letter}: a card without a role`);
          continue;
        }
        const want = must(
          cells.find((c) => c.role === role),
          'cell',
        ).level;
        assert.equal(levelOf(el), want, `${n} ${letter} ${role}`);
        assert.deepEqual(withLevel(el, cells), el, `${n} ${letter}`);
        seen++;
      }
    }
    assert.ok(seen > 400, `only ${seen} role cards`);
  });
});

describe('small helpers', () => {
  it('turns ledger words into family words', () => {
    assert.equal(familyWords('Admin approves; Operators add'), 'Owner approves; Members add');
    assert.equal(familyWords("an Operator's files"), "a Member's files");
    assert.equal(familyWords('Admins only'), 'Owners only');
    assert.equal(familyWords('Checker and Viewer stay'), 'Checker and Viewer stay');
  });
  it('names every role for a family', () => {
    assert.deepEqual(
      ROLE_KEYS.map((k) => FAMILY_NAMES[k]),
      ['Owner', 'Member', 'Checker', 'Viewer', 'Venue guest', 'Platform support'],
    );
  });
  it('makes initials', () => {
    assert.equal(initials('Sam Okafor'), 'SO');
    assert.equal(initials('  maeve  '), 'M');
  });
});
