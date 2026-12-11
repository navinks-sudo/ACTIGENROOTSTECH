import { useState, type ReactNode } from 'react';

/** A folded part (details/summary) whose inside is only drawn while it is open, so a closed fold holds no hidden buttons or links. */
export function Fold({
  summary,
  children,
  className,
  open = false,
}: {
  summary: ReactNode;
  children: ReactNode;
  className?: string;
  open?: boolean;
}): ReactNode {
  const [on, setOn] = useState(open);
  return (
    <details className={className} open={on || undefined} onToggle={(e) => setOn(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {on ? children : null}
    </details>
  );
}
