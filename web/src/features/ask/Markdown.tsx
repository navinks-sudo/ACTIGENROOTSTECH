import { useMemo, useState, type ReactNode } from 'react';
import type { SourceOut } from '../../../../shared/contract/chat.ts';
import { Link } from '../../router.tsx';
import { IconButton } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { parseMarkdown, type Inline } from './logic.ts';
import styles from './Ask.module.css';

const KIND_ICON = { person: 'user', file: 'file', page: 'book', event: 'clock' } as const;

/** A citation: the number in the answer, as a chip that opens the exact file, page or person. */
export function CiteChip({ source, n }: { source: SourceOut | undefined; n: number }): ReactNode {
  if (!source) return <span className={styles.citeMissing}>[{n}]</span>;
  return (
    <Link to={source.to} className={styles.cite} title={`${source.title}: ${source.snippet}`} aria-label={`Source ${n}: ${source.title}`}>
      <Icon name={KIND_ICON[source.kind]} size={12} />
      {n}
    </Link>
  );
}

function Line({ parts, sources }: { parts: Inline[]; sources: readonly SourceOut[] }): ReactNode {
  return parts.map((p, k) =>
    p.t === 'text' ? (
      <span key={k}>{p.v}</span>
    ) : p.t === 'bold' ? (
      <strong key={k}>{p.v}</strong>
    ) : p.t === 'em' ? (
      <em key={k}>{p.v}</em>
    ) : p.t === 'code' ? (
      <code key={k}>{p.v}</code>
    ) : (
      <CiteChip key={k} n={p.n} source={sources.find((s) => s.n === p.n)} />
    ),
  );
}

function CodeBlock({ lang, code }: { lang: string; code: string }): ReactNode {
  const [copied, setCopied] = useState(false);
  return (
    <figure className={styles.code}>
      <figcaption>
        <span>{lang || 'text'}</span>
        <IconButton
          size="sm"
          icon={copied ? 'check' : 'copy'}
          label={copied ? 'Copied' : 'Copy code'}
          onClick={() =>
            void navigator.clipboard?.writeText(code).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            })
          }
        />
      </figcaption>
      <pre>
        <code>{code}</code>
      </pre>
    </figure>
  );
}

/** An answer's Markdown, drawn as React elements: headings, lists, tables, code with Copy, and [n] as citation chips. */
export function Markdown({ text, sources }: { text: string; sources: readonly SourceOut[] }): ReactNode {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return (
    <div className={styles.md}>
      {blocks.map((b, k) => {
        switch (b.t) {
          case 'h': {
            // answers sit under the page's h1 and the message, so their headings start at h3
            const H = b.level <= 2 ? 'h3' : 'h4';
            return (
              <H key={k}>
                <Line parts={b.v} sources={sources} />
              </H>
            );
          }
          case 'p':
            return (
              <p key={k}>
                <Line parts={b.v} sources={sources} />
              </p>
            );
          case 'quote':
            return (
              <blockquote key={k}>
                <Line parts={b.v} sources={sources} />
              </blockquote>
            );
          case 'code':
            return <CodeBlock key={k} lang={b.lang} code={b.v} />;
          case 'list': {
            const L = b.ordered ? 'ol' : 'ul';
            return (
              <L key={k}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Line parts={it} sources={sources} />
                  </li>
                ))}
              </L>
            );
          }
          case 'table':
            return (
              <div key={k} className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      {b.head.map((c, j) => (
                        <th key={j} scope="col">
                          <Line parts={c} sources={sources} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, x) => (
                          <td key={x}>
                            <Line parts={c} sources={sources} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
