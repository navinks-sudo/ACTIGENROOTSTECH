import { useState, type ReactNode } from 'react';
import { cssVars } from '../ui/cssVars.ts';
import { cx } from '../ui/cx.ts';
import { VisuallyHidden } from '../ui/VisuallyHidden.tsx';
import { staggerDelay } from './tokens.ts';
import { useInView } from './hooks.ts';
import styles from './TreeDraw.module.css';

export interface TreeNode {
  id: string;
  label: string;
  /** Position in the box, 0 to 100 across and down. */
  x: number;
  y: number;
}
export interface TreeLink {
  from: string;
  to: string;
}
export interface TreeDrawProps {
  nodes: readonly TreeNode[];
  links: readonly TreeLink[];
  label: string;
  onSelect?: (id: string) => void;
  /** The person the tree is about: drawn stronger, and named as the current one for screen readers. */
  current?: string;
}

/** A family tree whose branches draw in and whose people pop in after them. Hovering or focusing a person lights up their branches. The same facts are in a list for screen readers. */
export function TreeDraw({ nodes, links, label, onSelect, current }: TreeDrawProps): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  const [focus, setFocus] = useState<string | null>(null);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const kin = (id: string): string[] => links.filter((l) => l.from === id || l.to === id).map((l) => (l.from === id ? l.to : l.from));
  const lit = new Set(focus === null ? [] : [focus, ...kin(focus)]);
  if (nodes.length === 0) return <p className={styles.empty}>No people in this tree yet.</p>;
  return (
    <div ref={ref} className={cx(styles.tree, seen && styles.in)} data-dim={focus !== null}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {links.map((l, i) => {
          const a = byId.get(l.from);
          const b = byId.get(l.to);
          if (!a || !b) return null;
          const mid = (a.y + b.y) / 2;
          return (
            <path
              key={`${l.from}-${l.to}`}
              d={`M${a.x} ${a.y} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.y}`}
              pathLength={1}
              className={styles.branch}
              data-lit={focus !== null && (l.from === focus || l.to === focus)}
              style={cssVars({ '--delay': `${staggerDelay(i)}ms` })}
            />
          );
        })}
      </svg>
      {nodes.map((n, i) => (
        <button
          key={n.id}
          type="button"
          className={styles.node}
          data-lit={lit.has(n.id)}
          data-current={n.id === current || undefined}
          aria-current={n.id === current || undefined}
          style={cssVars({ '--x': `${n.x}%`, '--y': `${n.y}%`, '--delay': `${staggerDelay(links.length) + staggerDelay(i)}ms` })}
          onPointerEnter={() => setFocus(n.id)}
          onPointerLeave={() => setFocus(null)}
          onFocus={() => setFocus(n.id)}
          onBlur={() => setFocus(null)}
          onClick={() => onSelect?.(n.id)}
        >
          {n.label}
        </button>
      ))}
      <VisuallyHidden as="div">
        <ul aria-label={label}>
          {nodes.map((n) => (
            <li key={n.id}>
              {n.label}
              {n.id === current ? ' (this person)' : ''}
              {kin(n.id).length
                ? `, connected to ${kin(n.id)
                    .map((k) => byId.get(k)?.label ?? k)
                    .join(', ')}`
                : ''}
            </li>
          ))}
        </ul>
      </VisuallyHidden>
    </div>
  );
}
