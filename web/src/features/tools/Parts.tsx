// The parts every feature page has, made from the feature ledger and the role matrix. Each one is a small typed component.
import type { ReactNode } from 'react';
import type { FeatureDetail } from '../../../../shared/contract/features.ts';
import type { Level } from '../../../../shared/schema.ts';
import { cx } from '../../ui/cx.ts';
import {
  FAMILY_NAMES,
  LEGEND,
  LEVEL_LOOK,
  RECORDED_REASON,
  SAMPLE_PICTURES_NOTE,
  SHOWN_ROLES,
  TAG_TONE,
  WHO_NOTE,
  buildNote,
  initials,
  recorded,
  roleLetter,
  whoIntro,
  whoRows,
  type Head,
  type RoleKey,
  type Tag,
} from './model.ts';
import { GlyphIcon } from './task/TaskView.tsx';
import task from './task/Task.module.css';
import styles from './Tool.module.css';

/** A role's round chip. `on` is the role being looked at. */
export function RoleChip({ role, on = false }: { role: RoleKey; on?: boolean }): ReactNode {
  return (
    <span className={cx(task.rl, on && task.on)} aria-current={on || undefined}>
      <i aria-hidden="true">{roleLetter(role)}</i>
      {FAMILY_NAMES[role]}
    </span>
  );
}

/** What a role may do here, in the colour and with the icon the design gives each level. */
export function LevelChip({ level }: { level: Level }): ReactNode {
  const look = LEVEL_LOOK[level];
  return (
    <span className={cx(task.pc, task[look.word])}>
      <GlyphIcon name={look.icon} size={13} />
      {level}
    </span>
  );
}

const TAG_CLASS: Readonly<Record<'ok' | 'warn' | '', string | undefined>> = { ok: task.ok, warn: task.warn, '': undefined };
export const StatusBadge = ({ tag }: { tag: Tag }): ReactNode => <span className={cx(task.badge, TAG_CLASS[TAG_TONE[tag]])}>{tag}</span>;

/** The top of the page: the title, what it is for, and where the feature stands. */
export function Header({ d }: { d: FeatureDetail }): ReactNode {
  const f = d.feature;
  return (
    <div className={styles.head}>
      <div className={styles.titles}>
        <h1 id="page-title" tabIndex={-1} className={styles.title}>
          {f.title}
        </h1>
        <span className={styles.sub}>{f.subtitle}</span>
      </div>
      <span className={styles.sp} />
      <div className={styles.chips}>
        <span className={styles.number}>Feature {f.no}</span>
        <StatusBadge tag={f.tag} />
        <span className={cx(task.chipf, styles.module)}>{f.module}</span>
      </div>
    </div>
  );
}

/** "Viewing as": which role the page is being read as. It follows the person who is signed in. */
export function ViewingAs({
  name,
  roleKey,
  roleLabel,
  sentence,
}: {
  name: string;
  roleKey: RoleKey;
  roleLabel: string;
  sentence: string;
}): ReactNode {
  return (
    <div className={styles.strip}>
      <div className={styles.roles}>
        <span className={styles.eyebrow}>Viewing as</span>
        {SHOWN_ROLES.map((k) => (
          <RoleChip key={k} role={k} on={k === roleKey} />
        ))}
      </div>
      <span className={styles.sp} />
      <span className={styles.showing}>
        <span className={task.avatar} aria-hidden="true">
          {initials(name)}
        </span>
        {`Showing ${name} as ${roleLabel}.${sentence ? ` ${sentence}` : ''}`}
      </span>
    </div>
  );
}

/** Who can do what, one row for each role, straight from the role matrix. */
export function WhoCanDo({ d, mine }: { d: FeatureDetail; mine: RoleKey }): ReactNode {
  return (
    <section className={cx(styles.card, styles.g6)} aria-label="Who can do what">
      <div className={styles.line}>
        <h2 className={cx(styles.h5, styles.sp)}>Who can do what</h2>
        <span className={task.badge}>Proposed defaults</span>
      </div>
      <span className={styles.small}>{whoIntro(d)}</span>
      <ul className={styles.contents}>
        {whoRows(d.cells).map((r) => (
          <li key={r.key} className={styles.who}>
            <div className={cx(styles.line, styles.wrap)}>
              <RoleChip role={r.key} on={r.key === mine} />
              <LevelChip level={r.level} />
            </div>
            <span className={styles.detail}>
              {r.detail}
              {r.source ? <> </> : null}
              {r.source ? <span className={styles.source}>[{r.source}]</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <span className={styles.footnote}>{WHO_NOTE}</span>
    </section>
  );
}

/** Who approves, what is written down, and what stays private. */
export function Recorded({ d }: { d: FeatureDetail }): ReactNode {
  const r = recorded(d);
  return (
    <section className={cx(styles.card, styles.g8)} aria-label="Recorded, private and checked">
      <h2 className={styles.h5}>Recorded, private and checked</h2>
      <dl className={styles.contents}>
        <div className={styles.group}>
          <dt>Who approves</dt>
          <dd>{r.approves}</dd>
        </div>
        <div className={styles.group}>
          <dt>What is recorded</dt>
          <dd>{r.recorded}</dd>
        </div>
        <div className={styles.group}>
          <dt>Private by default</dt>
          <dd>{r.private}</dd>
        </div>
      </dl>
      <div className={styles.sentence}>
        <GlyphIcon name="shield" size={13} />
        <span>{RECORDED_REASON}</span>
      </div>
    </section>
  );
}

/** "If something goes wrong": the words the feature's own page gives, three lines. */
export function IfWrong({ lines }: { lines: readonly [string, string, string] }): ReactNode {
  return (
    <section className={cx(styles.card, styles.g8)} aria-label={lines[0]}>
      <h2 className={styles.h5}>{lines[0]}</h2>
      <div className={cx(task.ban, task.ok)}>
        <GlyphIcon name="undo" size={16} />
        <span>{lines[1]}</span>
      </div>
      <span className={styles.small}>{lines[2]}</span>
    </section>
  );
}

/** The build note under the cards: module, the date of the last design review, and what the board adds. */
export const BuildNote = ({ d, tail }: { d: Head; tail: string }): ReactNode => <div className={styles.note}>{buildNote(d, tail)}</div>;

/** What Ready, Preview and Later mean. */
export function Key(): ReactNode {
  return (
    <div className={styles.key}>
      {LEGEND.map((l) => (
        <KeyItem key={l.tag} tag={l.tag} says={l.says} />
      ))}
      <span className={styles.sp} />
      <span>{SAMPLE_PICTURES_NOTE}</span>
    </div>
  );
}
const KeyItem = ({ tag, says }: { tag: Tag; says: string }): ReactNode => (
  <span className={styles.keyItem}>
    <StatusBadge tag={tag} />
    {says}
  </span>
);
