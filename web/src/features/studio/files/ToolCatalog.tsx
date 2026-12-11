import { useState, type ReactNode } from 'react';
import { features, type FeatureCard } from '../../../../../shared/contract/features.ts';
import type { FileOut } from '../../../../../shared/contract/library.ts';
import { call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { SearchBox } from '../../../ui/SearchBox.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { Fold } from '../kit/Fold.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Status } from '../kit/Status.tsx';
import kit from '../kit/kit.module.css';
import styles from './files.module.css';
import { TOOL_GROUPS } from './toolGroups.ts';
import { toolHref } from './toolsFor.ts';

const STATE: Record<FeatureCard['status'], string> = {
  built: 'Ready',
  built_except_ai: 'Type it yourself for now',
  not_built: 'Preview',
};

/** The tools in plain groups, with a search box. With a file, only the tools for that kind of file, each opening with the file picked. */
export function ToolCatalog({ file, only }: { file?: Pick<FileOut, 'id' | 'kind'>; only?: readonly number[] }): ReactNode {
  const list = useResource(() => call(features.list, {}), 'studio-tool-catalog');
  const family = useMe().accountType === 'individual';
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  return (
    <div className={styles.catalog}>
      <SearchBox label="Find a tool" value={q} onChange={setQ} />
      <Status q={list} rows={4}>
        {(d) => {
          const byNo = new Map(d.features.map((f) => [f.no, f]));
          const mine = TOOL_GROUPS.filter((g) => (file ? g.kinds.includes(file.kind) : true));
          // the tools of these groups the role may not open: not listed, but each can be asked for (never a dead end)
          const asked = mine.flatMap((g) => g.nos.filter((n) => (!only || only.includes(n)) && byNo.get(n)?.level === 'Hidden'));
          const ask =
            asked.length > 0 ? (
              <Fold
                className={styles.ask}
                summary={`${asked.length} more ${asked.length === 1 ? 'tool is' : 'tools are'} not part of your role. Ask for one`}
              >
                <ul>
                  {asked.map((n) => (
                    <li key={n}>
                      <Link className={kit.link} to={`/app/request-access/${n}`}>
                        Ask for {byNo.get(n)?.title ?? 'this tool'}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Fold>
            ) : null;
          const groups = mine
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
          if (groups.length === 0)
            return (
              <>
                <p className={kit.empty}>{needle ? 'No tool matches. Try fewer words.' : 'No tool for this is part of your role.'}</p>
                {ask}
              </>
            );
          const list = groups.map(({ g, tools }) => (
            <section key={g.id} className={styles.group} aria-label={g.title}>
              <h3>{g.title}</h3>
              <ul>
                {tools.map((f) => (
                  <li key={f.no}>
                    <Link className={styles.tool} to={toolHref(family, f.no, file?.id)} data-tool={f.no}>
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
          return (
            <>
              {list}
              {ask}
            </>
          );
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
  const family = useMe().accountType === 'individual';
  const shown = (list.data?.features ?? []).filter((f) => nos.includes(f.no) && f.level !== 'Hidden');
  if (shown.length === 0) return null;
  return (
    <nav className={styles.toolLinks} aria-label={title}>
      <span>{title}</span>
      {shown.map((f) => (
        <Link key={f.no} to={toolHref(family, f.no)} className={styles.toolLink} data-tool={f.no}>
          {f.title}
        </Link>
      ))}
    </nav>
  );
}
