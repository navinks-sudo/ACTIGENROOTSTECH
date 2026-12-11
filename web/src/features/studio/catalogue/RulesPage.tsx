import { useMemo, useState, type ReactNode } from 'react';
import { features } from '../../../../../shared/contract/features.ts';
import { ApiError, call } from '../../../api.ts';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { Closed } from '../kit/Closed.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { Switch } from '../kit/Switch.tsx';
import kit from '../kit/kit.module.css';
import { RULE_GROUPS, type RuleRow } from './data.ts';
import { Legend, TAG_TONE } from './Legend.tsx';
import styles from './catalogue.module.css';

const say = (e: unknown): string => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
type Values = Record<string, string | number | boolean | string[]>;
const ALL = RULE_GROUPS.flatMap((g) => g.rows);

/** S5-35: the switches that keep faces, AI stories, originals and exports safe. The position of each switch is saved for the workspace; a locked switch cannot be moved by anyone. Most of these features are not built yet, and the page says so beside each one. */
export function RulesPage(): ReactNode {
  useCrumb('Rules');
  const me = useMe();
  const may = me.platform['roles.manage'] !== undefined && me.platform['roles.manage'] !== 'Hidden';
  const q = useResource(async () => {
    const list = await call(features.list, {});
    const open = new Set(list.features.filter((f) => f.level !== 'Hidden').map((f) => f.no));
    const saved = await Promise.all(
      ALL.filter((r) => open.has(r.no)).map(
        async (r) =>
          [
            r.no,
            await call(features.settings, {}, { n: r.no }).then(
              (s): Values => s.values,
              (): Values => ({}),
            ),
          ] as const,
      ),
    );
    return { list, saved: new Map(saved) };
  }, `rules-${me.id}`);
  const [mine, setMine] = useState<Readonly<Record<number, boolean>>>({});
  const [busy, setBusy] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const names = useMemo(() => new Map((q.data?.list.features ?? []).map((f) => [f.no, f] as const)), [q.data]);
  if (!may) return <Closed who="an Admin of this workspace" />;
  const stored = (r: RuleRow): boolean => {
    const v = q.data?.saved.get(r.no)?.on;
    return typeof v === 'boolean' ? v : r.on;
  };
  const value = (r: RuleRow): boolean => (r.locked ? r.on : (mine[r.no] ?? stored(r)));
  const changed = ALL.filter((r) => !r.locked && !r.chip && mine[r.no] !== undefined && mine[r.no] !== stored(r));
  const save = async (): Promise<void> => {
    setBusy('loading');
    setProblem('');
    try {
      for (const r of changed) {
        await call(features.saveSettings, { values: { ...(q.data?.saved.get(r.no) ?? {}), on: mine[r.no] ?? r.on } }, { n: r.no });
      }
      setMine({});
      q.reload();
      setBusy('success');
      window.setTimeout(() => setBusy('idle'), 1500);
    } catch (e) {
      setProblem(say(e));
      setBusy('idle');
    }
  };
  return (
    <div className={kit.page}>
      <Status q={q} rows={8}>
        {() => (
          <>
            <PageHeader
              title="Safety, privacy and sharing rules"
              sub="The switches that keep faces, AI stories, originals and exports safe. Locked rows cannot be turned off by anyone."
              actions={
                <>
                  {me.sample ? <Chip tone="amber">All numbers are samples</Chip> : null}
                  <Button state={busy} disabled={changed.length === 0} onClick={() => void save()}>
                    Save rules{changed.length ? ` (${changed.length})` : ''}
                  </Button>
                </>
              }
            />
            {problem ? (
              <p className={kit.problemText} role="alert">
                {problem}
              </p>
            ) : null}
            <div className={styles.groups}>
              {RULE_GROUPS.map((g) => (
                <Panel key={g.id} title={g.title} aside={<Chip tone="teal">{g.note}</Chip>}>
                  <div role="group" aria-label={g.title}>
                    {g.rows
                      .filter((r) => names.get(r.no)?.level !== 'Hidden')
                      .map((r) => {
                        const f = names.get(r.no);
                        return (
                          <div key={r.no} className={styles.rule}>
                            <span className={styles.no}>{r.no}</span>
                            {r.chip ? (
                              <span className={styles.ruleText}>
                                <b>{f?.name ?? `Feature ${r.no}`}</b>
                                <span>{r.hint}</span>
                              </span>
                            ) : (
                              <Switch
                                label={f?.name ?? `Feature ${r.no}`}
                                hint={r.hint}
                                on={value(r)}
                                locked={r.locked ?? false}
                                onChange={(on) => setMine({ ...mine, [r.no]: on })}
                              />
                            )}
                            <span className={styles.ruleEnd}>
                              {f ? <Chip tone={TAG_TONE[f.tag]}>{f.tag}</Chip> : null}
                              {r.locked ? (
                                <Chip icon="lock">{r.on ? 'Locked on' : 'Locked off'}</Chip>
                              ) : r.chip ? (
                                <Chip tone="teal">{r.chip}</Chip>
                              ) : null}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                  {g.footer ? <p className={styles.foot}>{g.footer}</p> : null}
                </Panel>
              ))}
            </div>
            <p className={kit.mutInline}>
              <Icon name="alert" size={14} /> A switch is saved for the workspace now. A feature marked Later takes it up when the feature
              is built; nothing is switched on behind it today. The numbers beside some rows are proposed defaults for the owner to confirm.
            </p>
            <Legend />
          </>
        )}
      </Status>
    </div>
  );
}
