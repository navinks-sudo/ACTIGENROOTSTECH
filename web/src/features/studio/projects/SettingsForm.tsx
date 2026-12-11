import type { ReactNode } from 'react';
import {
  DOC_TYPES,
  LANGUAGE_NAMES,
  Lang,
  ProjectSettings,
  TAG_TYPES,
  type PatternPart,
  type Rule,
  type TagDef,
} from '../../../../../shared/contract/projects.ts';
import { patternWords } from '../../../../../shared/projectRules.ts';
import { Button, IconButton } from '../../../ui/Button.tsx';
import { Switch } from '../kit/Switch.tsx';
import kit from '../kit/kit.module.css';
import styles from './projects.module.css';

const LANGS = Lang.options;
const INDIAN: readonly string[] = ['hi', 'ml', 'ta', 'kn', 'te', 'bn', 'mr', 'pa', 'gu', 'ur'];
const LANG_GROUPS = [
  { id: 'in', label: 'Indian languages', has: (l: string) => INDIAN.includes(l) },
  { id: 'eu', label: 'English and European languages', has: (l: string) => !INDIAN.includes(l) },
];
const DOC_WORDS: Record<(typeof DOC_TYPES)[number], string> = {
  baptism: 'Baptism',
  birth: 'Birth',
  marriage: 'Marriage',
  death: 'Death or burial',
  census: 'Census',
  will: 'Will',
  deed: 'Deed',
  letter: 'Letter',
  register: 'Register',
  certificate: 'Certificate',
  newspaper: 'Newspaper',
  other: 'Other',
};
const TYPE_WORDS: Record<TagDef['type'], string> = {
  person: 'A person',
  date: 'A date',
  place: 'A place',
  text: 'Words',
  number: 'A number',
};
const KIND_WORDS: Record<Rule['kind'], string> = {
  required: 'Must be filled in',
  not_after_today: 'Not after today',
  date_between: 'Between two dates',
  one_of: 'One of a list',
  matches: 'Looks like',
};
const KINDS = Object.keys(KIND_WORDS).filter((k): k is Rule['kind'] => k in KIND_WORDS);
const PART_WORDS: Record<PatternPart['part'], string> = { digits: 'Digits', letters: 'Letters', text: 'These characters' };

/** A fresh rule of a kind, for a tag. */
function ruleOf(kind: Rule['kind'], tag: string): Rule {
  if (kind === 'date_between') return { tag, kind, from: '1800', to: '1950' };
  if (kind === 'one_of') return { tag, kind, values: ['Yes'] };
  if (kind === 'matches') return { tag, kind, parts: [{ part: 'digits', min: 1, max: 4 }] };
  return { tag, kind };
}
const partOf = (p: PatternPart['part']): PatternPart => (p === 'text' ? { part: 'text', text: '/' } : { part: p, min: 1, max: 4 });
const num = (v: string): number => Math.max(1, Math.min(20, Math.round(Number(v)) || 1));

/** The first plain-words reason these settings cannot be saved, or "" when they can. The same check the server makes. */
export function settingsProblem(s: ProjectSettings): string {
  const r = ProjectSettings.safeParse(s);
  if (r.success) return '';
  const first = r.error.issues[0];
  return first?.code === 'custom' ? first.message : 'Some details are not filled in right. Check the tags and rules.';
}

/** The settings of one project, as a form. With `readOnly` it shows the same things without letting them change. */
export function SettingsForm({
  value,
  onChange,
  readOnly = false,
  workflows,
  idBase,
}: {
  value: ProjectSettings;
  onChange: (next: ProjectSettings) => void;
  readOnly?: boolean;
  workflows: readonly { id: string; name: string }[];
  idBase: string;
}): ReactNode {
  const s = value;
  const set = (patch: Partial<ProjectSettings>): void => onChange({ ...s, ...patch });
  const setTag = (i: number, t: TagDef): void => {
    const old = s.tags[i]?.name ?? '';
    // a renamed tag takes its rules with it
    set({ tags: s.tags.map((x, n) => (n === i ? t : x)), rules: s.rules.map((r) => (r.tag === old ? { ...r, tag: t.name } : r)) });
  };
  const setRule = (i: number, r: Rule): void => set({ rules: s.rules.map((x, n) => (n === i ? r : x)) });
  const toggle = <T,>(list: readonly T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const firstTag = s.tags[0]?.name ?? '';

  return (
    <fieldset className={styles.settings} disabled={readOnly}>
      <section className={styles.setGroup} aria-labelledby={`${idBase}-lang`}>
        <h3 id={`${idBase}-lang`}>Languages on the pages</h3>
        {LANG_GROUPS.map((g) => (
          <div key={g.id} className={styles.langGroup} role="group" aria-labelledby={`${idBase}-lang-${g.id}`}>
            <span id={`${idBase}-lang-${g.id}`} className={styles.langHead}>
              {g.label}
            </span>
            <div className={styles.langGrid}>
              {LANGS.filter(g.has).map((l) => (
                <label key={l} className={styles.pick}>
                  <input type="checkbox" checked={s.languages.includes(l)} onChange={() => set({ languages: toggle(s.languages, l) })} />
                  <span>{LANGUAGE_NAMES[l]}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
        <label className={styles.setField}>
          <span>Translate into</span>
          <select
            className={kit.select}
            value={s.target_language ?? ''}
            onChange={(e) => {
              const v = Lang.safeParse(e.target.value);
              set({ target_language: v.success ? v.data : null });
            }}
          >
            <option value="">Do not translate</option>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {LANGUAGE_NAMES[l]}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className={styles.setGroup} aria-labelledby={`${idBase}-types`}>
        <h3 id={`${idBase}-types`}>Kinds of record expected</h3>
        <div className={styles.pickList} role="group" aria-labelledby={`${idBase}-types`}>
          {DOC_TYPES.map((d) => (
            <label key={d} className={styles.pick}>
              <input type="checkbox" checked={s.doc_types.includes(d)} onChange={() => set({ doc_types: toggle(s.doc_types, d) })} />
              <span>{DOC_WORDS[d]}</span>
            </label>
          ))}
        </div>
      </section>

      <section className={styles.setGroup} aria-labelledby={`${idBase}-tags`}>
        <h3 id={`${idBase}-tags`}>Tags to fill in on each page</h3>
        {s.tags.length === 0 ? <p className={kit.empty}>No tags yet.</p> : null}
        <ul className={styles.rows}>
          {s.tags.map((t, i) => (
            <li key={i} className={styles.row}>
              <label className={styles.setField}>
                <span>Name</span>
                <input value={t.name} maxLength={40} onChange={(e) => setTag(i, { ...t, name: e.target.value })} />
              </label>
              <label className={styles.setField}>
                <span>What it holds</span>
                <select
                  className={kit.select}
                  value={t.type}
                  onChange={(e) => setTag(i, { ...t, type: TAG_TYPES.find((x) => x === e.target.value) ?? 'text' })}
                >
                  {TAG_TYPES.map((x) => (
                    <option key={x} value={x}>
                      {TYPE_WORDS[x]}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.pick}>
                <input type="checkbox" checked={t.required} onChange={(e) => setTag(i, { ...t, required: e.target.checked })} />
                <span>Must be filled in</span>
              </label>
              {readOnly ? null : (
                <Button
                  variant="quiet"
                  size="sm"
                  icon="trash"
                  aria-label={`Remove the tag ${t.name || 'without a name'}`}
                  onClick={() => set({ tags: s.tags.filter((_x, n) => n !== i), rules: s.rules.filter((r) => r.tag !== t.name) })}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
        {readOnly || s.tags.length >= 30 ? null : (
          <Button
            variant="ghost"
            size="sm"
            icon="plus"
            onClick={() => set({ tags: [...s.tags, { name: `Tag ${s.tags.length + 1}`, type: 'text', required: false }] })}
          >
            Add a tag
          </Button>
        )}
      </section>

      <section className={styles.setGroup} aria-labelledby={`${idBase}-rules`}>
        <h3 id={`${idBase}-rules`}>Rules checked when a value is saved</h3>
        {s.rules.length === 0 ? <p className={kit.empty}>No rules yet.</p> : null}
        <ul className={styles.rows}>
          {s.rules.map((r, i) => (
            <li key={i} className={styles.row}>
              <label className={styles.setField}>
                <span>Tag</span>
                <select className={kit.select} value={r.tag} onChange={(e) => setRule(i, { ...r, tag: e.target.value })}>
                  {s.tags.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.setField}>
                <span>Rule</span>
                <select
                  className={kit.select}
                  value={r.kind}
                  onChange={(e) => setRule(i, ruleOf(KINDS.find((k) => k === e.target.value) ?? 'required', r.tag))}
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {KIND_WORDS[k]}
                    </option>
                  ))}
                </select>
              </label>
              {r.kind === 'date_between' ? (
                <>
                  <label className={styles.setField}>
                    <span>From</span>
                    <input
                      value={r.from}
                      maxLength={10}
                      placeholder="1800"
                      onChange={(e) => setRule(i, { ...r, from: e.target.value.trim() })}
                    />
                  </label>
                  <label className={styles.setField}>
                    <span>To</span>
                    <input
                      value={r.to}
                      maxLength={10}
                      placeholder="1950-12-31"
                      onChange={(e) => setRule(i, { ...r, to: e.target.value.trim() })}
                    />
                  </label>
                </>
              ) : r.kind === 'one_of' ? (
                <label className={styles.setField}>
                  <span>Allowed values, with commas between</span>
                  <input
                    value={r.values.join(', ')}
                    onChange={(e) =>
                      setRule(i, {
                        ...r,
                        values: e.target.value
                          .split(',')
                          .map((v) => v.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </label>
              ) : r.kind === 'matches' ? (
                <PatternBuilder parts={r.parts} readOnly={readOnly} onChange={(parts) => setRule(i, { ...r, parts })} />
              ) : null}
              {readOnly ? null : (
                <Button
                  variant="quiet"
                  size="sm"
                  icon="trash"
                  aria-label="Remove this rule"
                  onClick={() => set({ rules: s.rules.filter((_x, n) => n !== i) })}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
        {readOnly ? null : (
          <Button
            variant="ghost"
            size="sm"
            icon="plus"
            disabled={!firstTag || s.rules.length >= 60}
            onClick={() => set({ rules: [...s.rules, ruleOf('required', firstTag)] })}
          >
            Add a rule
          </Button>
        )}
        {!firstTag && !readOnly ? <p className={kit.mutInline}>Add a tag first; every rule is for one tag.</p> : null}
      </section>

      <section className={styles.setGroup} aria-labelledby={`${idBase}-auto`}>
        <h3 id={`${idBase}-auto`}>When files arrive</h3>
        <Switch
          label="Start by itself when files arrive"
          hint="Each new file in this project starts the workflow chosen below. Steps that need the reading engine say Not connected."
          on={s.auto_start}
          disabled={readOnly}
          onChange={(on) => set({ auto_start: on })}
        />
        <label className={styles.setField}>
          <span>Workflow to start</span>
          <select
            className={kit.select}
            value={s.workflow_id ?? ''}
            onChange={(e) => set({ workflow_id: workflows.find((w) => w.id === e.target.value)?.id ?? null })}
          >
            <option value="">None</option>
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        {s.auto_start && !s.workflow_id ? (
          <p className={kit.mutInline}>Choose a workflow, or nothing will start. Workflows are made on the Workflows page.</p>
        ) : null}
      </section>
    </fieldset>
  );
}

/** "Looks like": pieces in order, each so many digits, so many letters, or some fixed characters. */
function PatternBuilder({
  parts,
  onChange,
  readOnly,
}: {
  parts: readonly PatternPart[];
  onChange: (p: PatternPart[]) => void;
  readOnly: boolean;
}): ReactNode {
  const put = (i: number, p: PatternPart): void => onChange(parts.map((x, n) => (n === i ? p : x)));
  return (
    <div className={styles.pattern} role="group" aria-label="Looks like">
      {parts.map((p, i) => (
        <span key={i} className={styles.patternPart}>
          <select
            className={kit.select}
            aria-label={`Piece ${i + 1}`}
            value={p.part}
            onChange={(e) => put(i, partOf(e.target.value === 'letters' ? 'letters' : e.target.value === 'text' ? 'text' : 'digits'))}
          >
            {Object.entries(PART_WORDS).map(([k, w]) => (
              <option key={k} value={k}>
                {w}
              </option>
            ))}
          </select>
          {p.part === 'text' ? (
            <input
              aria-label={`Characters of piece ${i + 1}`}
              value={p.text}
              maxLength={10}
              onChange={(e) => put(i, { ...p, text: e.target.value })}
            />
          ) : (
            <>
              <input
                type="number"
                min={1}
                max={20}
                aria-label={`Fewest of piece ${i + 1}`}
                value={p.min}
                onChange={(e) => put(i, { ...p, min: num(e.target.value) })}
              />
              <span aria-hidden="true">to</span>
              <input
                type="number"
                min={1}
                max={20}
                aria-label={`Most of piece ${i + 1}`}
                value={p.max}
                onChange={(e) => put(i, { ...p, max: num(e.target.value) })}
              />
            </>
          )}
          {readOnly || parts.length === 1 ? null : (
            <IconButton size="sm" icon="x" label={`Remove piece ${i + 1}`} onClick={() => onChange(parts.filter((_x, n) => n !== i))} />
          )}
        </span>
      ))}
      {readOnly || parts.length >= 10 ? null : (
        <Button variant="quiet" size="sm" icon="plus" onClick={() => onChange([...parts, partOf('text')])}>
          Add a piece
        </Button>
      )}
      <span className={kit.mutInline}>Looks like: {patternWords(parts)}</span>
    </div>
  );
}
