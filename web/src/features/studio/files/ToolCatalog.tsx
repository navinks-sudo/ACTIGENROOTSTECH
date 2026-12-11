import { useState, type ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../../shared/contract/features.ts';
import type { FileOut } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { SearchBox } from '../../../ui/SearchBox.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import styles from './files.module.css';
import { TOOL_GROUPS } from './toolGroups.ts';

const STATE: Record<FeatureCard['status'], string> = {
  built: 'Ready',
  built_except_ai: 'Type the result until the engine is on',
  not_built: 'Preview',
};

/** The tools in plain groups, with a search box. With a file, only the tools for that kind of file, each opening with the file picked. */
export function ToolCatalog({ file, only }: { file?: Pick<FileOut, 'id' | 'kind'>; only?: readonly number[] }): ReactNode {
  const list = useResource(() => call(features.list, {}), 'studio-tool-catalog');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  return (
    <div className={styles.catalog}>
      <SearchBox label="Find a tool" value={q} onChange={setQ} />
      <Status q={list} rows={4}>
        {(d) => {
          const byNo = new Map(d.features.map((f) => [f.no, f]));
          const groups = TOOL_GROUPS.filter((g) => (file ? g.kinds.includes(file.kind) : true))
            .map((g) => ({
              g,
              tools: g.nos
                .filter((n) => !only || only.includes(n))
                .flatMap((n) => {
                  const f = byNo.get(n);
                  // a tool this role may not open is not listed at all
                  return f && f.level !== 'Hidden' && (!needle || `${f.title} ${f.subtitle}`.toLowerCase().includes(needle)) ? [f] : [];
                }),
            }))
            .filter((x) => x.tools.length > 0);
          if (groups.length === 0) return <p className={kit.empty}>No tool matches. Try fewer words.</p>;
          return groups.map(({ g, tools }) => (
            <section key={g.id} className={styles.group} aria-label={g.title}>
              <h3>{g.title}</h3>
              <ul>
                {tools.map((f) => (
                  <li key={f.no}>
                    <Link className={styles.tool} to={`/studio/tools/${f.no}${file ? `?file=${file.id}` : ''}`} data-tool={f.no}>
                      <b>{f.title}</b>
                      <span>{f.subtitle}</span>
                      <span className={styles.toolChips}>
                        <Chip tone={f.status === 'built' ? 'ok' : 'neutral'}>{STATE[f.status]}</Chip>
                        {f.level === 'Request approval' ? <Chip tone="amber">Needs approval</Chip> : null}
                        {f.level === 'View only' ? <Chip>View only</Chip> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ));
        }}
      </Status>
    </div>
  );
}

/** The Tools button of a file: the tools for that kind of file, in a window. */
export function FileTools({ file, size = 'md' }: { file: Pick<FileOut, 'id' | 'kind' | 'name'>; size?: 'sm' | 'md' }): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} variant="ghost" icon="wand" onClick={() => setOpen(true)}>
        Tools
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Tools for ${file.name}`}>
        {open ? <ToolCatalog file={file} /> : null}
      </Dialog>
    </>
  );
}

/** Every tool of the workspace, grouped, at /studio/tools. */
export function ToolsPage(): ReactNode {
  useCrumb('Tools');
  return (
    <div className={kit.page}>
      <PageHeader
        title="Tools"
        sub="Every tool, in plain groups. Tools for one file also open from that file's Tools button, with the file already picked."
      />
      <ToolCatalog />
    </div>
  );
}

/** A short row of tools for a place in the Studio (Projects, Connections, Review), so none needs a typed address. */
export function ToolLinks({ title, nos }: { title: string; nos: readonly number[] }): ReactNode {
  const list = useResource(() => call(features.list, {}), 'studio-tool-catalog');
  const shown = (list.data?.features ?? []).filter((f) => nos.includes(f.no) && f.level !== 'Hidden');
  if (shown.length === 0) return null;
  return (
    <nav className={styles.toolLinks} aria-label={title}>
      <span>{title}</span>
      {shown.map((f) => (
        <Link key={f.no} to={`/studio/tools/${f.no}`} className={styles.toolLink} data-tool={f.no}>
          {f.title}
        </Link>
      ))}
    </nav>
  );
}
