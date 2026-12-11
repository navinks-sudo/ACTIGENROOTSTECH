import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { people, type PersonOut } from '../../../../shared/contract/people.ts';
import { tree, type Relation, type TreeCard } from '../../../../shared/contract/tree.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { useLevel } from '../../session.tsx';
import { ErrorState, msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { useToast } from '../../ui/Toast.tsx';
import { VisuallyHidden } from '../../ui/VisuallyHidden.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { useNarrow } from '../person/useNarrow.ts';
import { Canvas, type CanvasApi, type Rect } from './Canvas.tsx';
import { labelTurn, loadPortraits, printTree, savePdf, savePng, treeSvg, years } from './exportTree.ts';
import {
  buildGraph,
  CARD,
  FAN,
  fanSegments,
  inView,
  layoutFor,
  nearest,
  pickFocus,
  segmentCentre,
  segmentPath,
  type Dir,
  type Layout,
  type ViewId,
} from './layout.ts';
import { AddRelative, Avatar, Panel, SEX_WORD } from './Panel.tsx';
import s from './Tree.module.css';

const VIEWS: readonly { id: ViewId; label: string; icon: ReactNode }[] = [
  { id: 'pedigree', label: 'Pedigree', icon: <ViewIcon d="M4 12h5M9 6v12M9 6h5M9 18h5M14 4v4M14 16v4M14 4h4M14 8h4M14 16h4M14 20h4" /> },
  { id: 'portrait', label: 'Portrait', icon: <ViewIcon d="M12 20v-5M6 15h12M6 15v-5M18 15v-5M4 10V6M8 10V6M16 10V6M20 10V6" /> },
  { id: 'family', label: 'Family', icon: <ViewIcon d="M7 4h4M13 4h4M9 4v4M15 4v4M9 8h6M12 8v4M8 12h8M8 12v4M16 12v4M6 20h4M14 20h4" /> },
  {
    id: 'descendants',
    label: 'Descendants',
    icon: <ViewIcon d="M12 4v5M6 9h12M6 9v5M18 9v5M3 14h6M15 14h6M3 14v4M9 14v4M15 14v4M21 14v4" />,
  },
  { id: 'fan', label: 'Fan chart', icon: <ViewIcon d="M3 18a9 9 0 0 1 18 0M7 18a5 5 0 0 1 10 0M12 9v4M5.6 11.6l3 2.4M18.4 11.6l-3 2.4" /> },
];
const GENS = [2, 3, 4, 5, 6, 7, 8];
const mayChange = (l: string | undefined): boolean => l === 'Full' || l === 'Limited';

function ViewIcon({ d }: { d: string }): ReactNode {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

const load = async () => {
  const [t, c] = await Promise.all([call(people.tree, {}), call(tree.cards, {})]);
  return { t, c };
};

/**
 * The family tree you can move around in: pedigree, portrait, family, descendants and fan views of the real people and links, a panel for the
 * chosen person, adding relatives where a role may, and saving the view as a picture or a PDF. `onList` goes back to the list of people.
 */
export function TreeView({ onList }: { onList: () => void }): ReactNode {
  const q = useData(load, 'family-tree-view');
  const level = useLevel();
  const canEdit = mayChange(level(76)) && mayChange(level(80));
  const canExport = level(81) === 'Full';
  const narrow = useNarrow();
  const toast = useToast();
  const [view, setView] = useState<ViewId>(() => (narrow ? 'portrait' : 'pedigree'));
  const [gens, setGens] = useState(4);
  const [colour, setColour] = useState<'generation' | 'branch'>('generation');
  const [focus, setFocus] = useState<string | null>(null);
  const [trail, setTrail] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [depth, setDepth] = useState<ReadonlyMap<string, number>>(new Map());
  const [adding, setAdding] = useState<{ of: string; relation: Relation } | null>(null);
  const [busy, setBusy] = useState<'' | 'png' | 'pdf' | 'print'>('');
  const canvas = useRef<CanvasApi>(null);
  const items = useRef<HTMLDivElement>(null);
  const pendingCentre = useRef<string | null>(null);

  const data = q.data;
  const g = useMemo(() => (data ? buildGraph(data.t.people, data.t.links) : null), [data]);
  const cards = useMemo(() => new Map((data?.c.cards ?? []).map((c) => [c.id, c])), [data]);
  const home = data?.c.home ?? null;
  // The person the tree starts with, once the data is here; kept while the data reloads.
  const current = focus && g?.people.has(focus) ? focus : g ? pickFocus(g, home) : null;

  const options = useMemo(() => ({ gens, depth, slots: canEdit }), [gens, depth, canEdit]);
  const layout: Layout | null = useMemo(
    () => (g && current && view !== 'fan' ? layoutFor(view, g, current, options) : null),
    [g, current, view, options],
  );
  const segments = useMemo(() => (g && current && view === 'fan' ? fanSegments(g, current, options) : []), [g, current, view, options]);
  const fanR = FAN.inner + Math.max(1, ...segments.map((x) => x.gen)) * FAN.ring;
  const fanBox = { w: 2 * fanR + 48, h: fanR + 64 };
  const centreOf = useCallback(
    (key: string): Rect | null => {
      if (layout) {
        const b = layout.boxes.find((x) => x.key === key) ?? layout.boxes.find((x) => x.id === key);
        return b ? { x: b.x, y: b.y, w: CARD.w, h: CARD.h } : null;
      }
      const seg = segments.find((x) => x.key === key) ?? segments.find((x) => x.id === key);
      if (!seg) return null;
      const c = segmentCentre(seg, fanR + 24, fanR + 24);
      return { x: c.x - 40, y: c.y - 20, w: 80, h: 40 };
    },
    [layout, segments, fanR],
  );
  const focusKey = layout ? (layout.boxes.find((b) => b.gen === 0 && b.id === current)?.key ?? null) : 'f';
  const focusAt = focusKey ? centreOf(focusKey) : null;

  // After the focus changes, the camera glides to the new person (the canvas fits a new shape first, then this centres).
  useEffect(() => {
    const id = pendingCentre.current;
    if (!id) return;
    const at = centreOf(id);
    if (!at) return;
    pendingCentre.current = null;
    const t = setTimeout(() => canvas.current?.centre(at.x + at.w / 2, at.y + at.h / 2), 30);
    return () => clearTimeout(t);
  }, [centreOf]);

  const makeFocus = (id: string): void => {
    if (!current || id === current) return;
    setTrail((t) => [...t.filter((x) => x !== id && x !== current), current].slice(-6));
    setFocus(id);
    setDepth(new Map());
    setActive(id);
    pendingCentre.current = id;
  };
  const backTo = (id: string): void => {
    setTrail((t) => t.slice(0, Math.max(0, t.indexOf(id))));
    setFocus(id);
    setDepth(new Map());
    setActive(id);
    pendingCentre.current = id;
  };
  const choose = (key: string, id: string): void => {
    setSelected(id);
    setActive(key);
  };
  const jump = (id: string): void => {
    const at = centreOf(id);
    setSelected(id);
    if (at) {
      setActive(layout?.boxes.find((b) => b.id === id)?.key ?? segments.find((x) => x.id === id)?.key ?? id);
      canvas.current?.centre(at.x + at.w / 2, at.y + at.h / 2);
    } else makeFocus(id);
  };
  const setHomePerson = async (id: string): Promise<void> => {
    try {
      await call(tree.setHome, { personId: id || null });
      toast(id ? `The tree now starts with ${g?.people.get(id)?.name ?? 'them'}.` : 'The tree chooses where to start again.');
      if (id) {
        setTrail([]);
        setFocus(id);
        setDepth(new Map());
        pendingCentre.current = id;
      }
      q.reload();
    } catch (e) {
      toast(msg(e), { tone: 'bad' });
    }
  };

  // Arrow keys move to the nearest person that way; the canvas handles + - and 0.
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const dir: Dir | null =
      e.key === 'ArrowLeft'
        ? 'left'
        : e.key === 'ArrowRight'
          ? 'right'
          : e.key === 'ArrowUp'
            ? 'up'
            : e.key === 'ArrowDown'
              ? 'down'
              : null;
    if (!dir) return;
    e.preventDefault();
    const points = layout
      ? layout.boxes.map((b) => ({ key: b.key, id: b.id, x: b.x + CARD.w / 2, y: b.y + CARD.h / 2 }))
      : segments.filter((x) => x.id).map((x) => ({ key: x.key, id: x.id ?? '', ...segmentCentre(x, fanR + 24, fanR + 24) }));
    const from = points.find((p) => p.key === active) ?? points.find((p) => p.key === focusKey) ?? points[0];
    if (!from) return;
    const to = nearest(from, dir, points) ?? from;
    setActive(to.key);
    const at = centreOf(to.key);
    if (at) canvas.current?.reveal(at);
    requestAnimationFrame(() =>
      items.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(to.key)}"]`)?.focus({ preventScroll: true }),
    );
  };

  const title =
    current && g ? `${g.people.get(current)?.name ?? 'Family'}: ${VIEWS.find((v) => v.id === view)?.label ?? ''}` : 'Family tree';
  const picture = async (): Promise<ReturnType<typeof treeSvg>> => {
    const who = g?.people ?? new Map<string, PersonOut>();
    return treeSvg({
      title: `Family tree · ${title}`,
      people: who,
      places: new Map([...cards.values()].map((c) => [c.id, c.place])),
      layout,
      fan: view === 'fan' ? { segments, colour } : null,
      portraits: layout ? await loadPortraits(new Set(layout.boxes.map((b) => b.id)), who, cards) : undefined,
    });
  };
  const run = async (what: 'png' | 'pdf' | 'print'): Promise<void> => {
    setBusy(what);
    try {
      const pic = await picture();
      if (what === 'png') await savePng(pic, title);
      else if (what === 'pdf') await savePdf(pic, title);
      else await printTree(pic, title);
      if (what !== 'print') toast(what === 'png' ? 'The picture of this view was saved.' : 'The PDF of this view was saved.');
    } catch (e) {
      toast(e instanceof Error ? e.message : msg(e), { tone: 'bad' });
    } finally {
      setBusy('');
    }
  };

  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!g || !data) return <p aria-busy="true">Drawing the tree…</p>;
  if (!current) return <p>No people yet. Add a person to start the tree.</p>;

  const width = layout ? layout.width : fanBox.w;
  const height = layout ? layout.height : fanBox.h;
  const map = layout
    ? layout.boxes.map((b) => ({ x: b.x, y: b.y, w: CARD.w, h: CARD.h, focus: b.gen === 0 && b.id === current }))
    : segments.filter((x) => x.id).map((x) => ({ ...rectOf(segmentCentre(x, fanR + 24, fanR + 24)), focus: x.gen === 0 }));
  const sorted = [...g.people.values()].sort((a, b) => a.name.localeCompare(b.name));
  const focusPerson = g.people.get(current);

  return (
    <div className={s.wrap}>
      <div className={s.bar}>
        <div className={s.views} role="group" aria-label="Show the tree as">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={s.view}
              aria-pressed={view === v.id}
              title={v.label}
              onClick={() => {
                setView(v.id);
                setDepth(new Map());
              }}
            >
              {v.icon}
              <span>{v.label}</span>
            </button>
          ))}
          <button type="button" className={s.view} aria-pressed={false} title="List" onClick={onList}>
            <Icon name="list" size={18} />
            <span>List</span>
          </button>
        </div>
        <label className={s.field}>
          Generations
          <select value={gens} onChange={(e) => setGens(Number(e.target.value))} disabled={view === 'family'}>
            {GENS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {view === 'fan' ? (
          <label className={s.field}>
            Colours
            <select value={colour} onChange={(e) => setColour(e.target.value === 'branch' ? 'branch' : 'generation')}>
              <option value="generation">By generation</option>
              <option value="branch">By family line</option>
            </select>
          </label>
        ) : null}
        <FindPerson people={sorted} onPick={jump} />
      </div>
      <div className={s.bar}>
        <nav aria-label="How you got here">
          <ol className={s.crumbs}>
            {trail.map((id) => (
              <li key={id}>
                <button type="button" onClick={() => backTo(id)}>
                  {g.people.get(id)?.name ?? ''}
                </button>
                <Icon name="chev" size={14} />
              </li>
            ))}
            <li>
              <span aria-current="true">{focusPerson?.name ?? ''}</span>
            </li>
          </ol>
        </nav>
        <span className={s.spacer} />
        <label className={s.field}>
          Start the tree with
          <select value={home ?? ''} onChange={(e) => void setHomePerson(e.target.value)}>
            <option value="">The tree’s own choice</option>
            {sorted
              .filter((p) => !p.masked)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <Button size="sm" variant="ghost" icon="download" state={busy === 'png' ? 'loading' : 'idle'} onClick={() => void run('png')}>
          Picture
        </Button>
        {canExport ? (
          <Button size="sm" variant="ghost" icon="file" state={busy === 'pdf' ? 'loading' : 'idle'} onClick={() => void run('pdf')}>
            PDF
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" icon="book" state={busy === 'print' ? 'loading' : 'idle'} onClick={() => void run('print')}>
          Print
        </Button>
      </div>
      <div className={s.stage}>
        <Canvas
          width={width}
          height={height}
          fitKey={`${view}-${gens}`}
          label="Family tree diagram"
          map={map}
          focusAt={focusAt}
          api={canvas}
          onKey={onKey}
        >
          {(rect) =>
            layout ? (
              <Cards
                layout={layout}
                rect={rect}
                g={g}
                cards={cards}
                focus={current}
                selected={selected}
                active={active ?? focusKey}
                canEdit={canEdit}
                itemsRef={items}
                onChoose={choose}
                onSlot={(of, relation) => setAdding({ of, relation })}
                onMore={(key, open) => {
                  setDepth((d) => new Map(d).set(key, open ? 0 : 3));
                }}
              />
            ) : (
              <div ref={items}>
                <svg
                  className={s.fan}
                  data-colour={colour}
                  width={fanBox.w}
                  height={fanBox.h}
                  role="group"
                  aria-label={`Fan chart of the ancestors of ${focusPerson?.name ?? ''}`}
                >
                  {segments.map((seg) => {
                    const p = seg.id ? g.people.get(seg.id) : undefined;
                    const c = segmentCentre(seg, fanR + 24, fanR + 24);
                    const isActive = (active ?? 'f') === seg.key;
                    if (!p) {
                      if (!canEdit || !seg.of || !seg.role) return null;
                      const of = seg.of;
                      const role = seg.role;
                      return (
                        <g
                          key={seg.key}
                          data-key={seg.key}
                          data-empty="true"
                          role="button"
                          tabIndex={isActive ? 0 : -1}
                          aria-label={`Add ${g.people.get(of)?.name ?? ''}'s ${role}`}
                          onClick={() => setAdding({ of, relation: role })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setAdding({ of, relation: role });
                            }
                          }}
                        >
                          <path d={segmentPath(seg, fanR + 24, fanR + 24)} />
                          {seg.gen <= 3 ? (
                            <text x={c.x} y={c.y} textAnchor="middle" transform={labelTurn(seg, c)} data-small={seg.gen > 2}>
                              + {role === 'father' ? 'Father' : 'Mother'}
                            </text>
                          ) : null}
                        </g>
                      );
                    }
                    const id = p.id;
                    return (
                      <g
                        key={seg.key}
                        data-key={seg.key}
                        data-g={seg.gen}
                        data-b={seg.branch}
                        role="button"
                        tabIndex={isActive ? 0 : -1}
                        aria-pressed={selected === id}
                        aria-label={`${p.name}, ${years(p) || 'no dates'}. ${seg.gen === 0 ? 'In focus' : `Generation ${seg.gen + 1}`}.`}
                        onClick={() => choose(seg.key, id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            choose(seg.key, id);
                          }
                        }}
                      >
                        <path d={segmentPath(seg, fanR + 24, fanR + 24)} />
                        <text
                          x={c.x}
                          y={c.y + (seg.gen === 0 ? -8 : 4)}
                          textAnchor="middle"
                          transform={seg.gen === 0 ? undefined : labelTurn(seg, c)}
                          data-small={seg.gen > 2}
                        >
                          {clip(p.name, seg.gen > 3 ? 14 : seg.gen > 2 ? 18 : 24)}
                        </text>
                        {seg.gen <= 2 && !p.masked ? (
                          <text
                            x={c.x}
                            y={c.y + (seg.gen === 0 ? 12 : 20)}
                            textAnchor="middle"
                            transform={seg.gen === 0 ? undefined : labelTurn(seg, c)}
                            data-small="true"
                          >
                            {years(p)}
                          </text>
                        ) : null}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )
          }
        </Canvas>
        {selected && g.people.has(selected) ? (
          <Panel
            id={selected}
            g={g}
            card={cards.get(selected)}
            canEdit={canEdit}
            isFocus={selected === current}
            narrow={narrow}
            onClose={() => setSelected(null)}
            onSelect={jump}
            onFocus={(id) => {
              makeFocus(id);
              setSelected(id);
            }}
            onAdd={(relation) => setAdding({ of: selected, relation })}
            onChanged={q.reload}
          />
        ) : null}
      </div>
      <p className={s.hint}>
        Drag to move, use the wheel or pinch to zoom. Press a person to see more; arrow keys move between people. Rows are generations.{' '}
        <span className={s.legend}>Dashed lines</span> are suggestions waiting for you.
      </p>
      {adding ? (
        <AddRelative
          g={g}
          of={adding.of}
          relation={adding.relation}
          onClose={() => setAdding(null)}
          onDone={(id) => {
            q.reload();
            setSelected(id);
          }}
        />
      ) : null}
    </div>
  );
}

const rectOf = (c: { x: number; y: number }): Rect => ({ x: c.x - 30, y: c.y - 14, w: 60, h: 28 });
const clip = (t: string, n: number): string => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** The cards, empty places and arrows that are in sight, as a list (each card a button, with a link to the person's page). */
function Cards({
  layout,
  rect,
  g,
  cards,
  focus,
  selected,
  active,
  canEdit,
  itemsRef,
  onChoose,
  onSlot,
  onMore,
}: {
  layout: Layout;
  rect: Rect;
  g: ReturnType<typeof buildGraph>;
  cards: ReadonlyMap<string, TreeCard>;
  focus: string;
  selected: string | null;
  active: string | null;
  canEdit: boolean;
  itemsRef: RefObject<HTMLDivElement | null>;
  onChoose: (key: string, id: string) => void;
  onSlot: (of: string, relation: Relation) => void;
  onMore: (key: string, open: boolean) => void;
}): ReactNode {
  const shown = inView(layout.boxes, rect);
  // The card that has keyboard focus is always drawn, even when it is outside the window.
  const keep = layout.boxes.find((b) => b.key === active);
  if (keep && !shown.includes(keep)) shown.push(keep);
  const tabbable = shown.some((b) => b.key === active) ? active : (shown.find((b) => b.id === focus)?.key ?? shown[0]?.key);
  return (
    <div ref={itemsRef}>
      <svg className={s.lines} width={layout.width} height={layout.height} aria-hidden="true" focusable="false">
        {layout.lines.map((l) => (
          <path key={l.key} d={l.d} data-kind={l.kind} data-suggested={l.suggested} />
        ))}
      </svg>
      <ul className={s.items} aria-label="People in this view">
        {shown.map((b) => {
          const p = g.people.get(b.id);
          if (!p) return null;
          const c = cards.get(b.id);
          const life = years(p);
          const words = [
            p.name,
            life,
            !p.masked && c?.place ? `from ${c.place}` : '',
            p.masked ? '' : `sex ${SEX_WORD[p.sex].toLowerCase()}`,
            b.gen === 0 ? 'in focus' : '',
            c?.sources ? `${c.sources} ${c.sources === 1 ? 'source' : 'sources'}` : '',
            c?.hints ? `${c.hints} ${c.hints === 1 ? 'suggestion' : 'suggestions'} waiting` : '',
            b.repeat ? 'shown again' : '',
          ].filter(Boolean);
          return (
            <li key={b.key} className={s.item} style={cssVars({ '--ix': `${b.x}px`, '--iy': `${b.y}px` })}>
              <button
                type="button"
                className={s.card}
                data-key={b.key}
                data-focus={b.gen === 0 && b.id === focus}
                data-repeat={b.repeat}
                aria-pressed={selected === b.id}
                aria-label={words.join(', ')}
                tabIndex={b.key === tabbable ? 0 : -1}
                onClick={() => onChoose(b.key, b.id)}
              >
                <Avatar p={p} card={c} />
                <span className={s.name}>{p.name}</span>
                <span className={s.dates}>{life || (p.masked ? 'Living' : 'No dates')}</span>
                {!p.masked && c?.place ? <span className={s.place}>{c.place}</span> : null}
              </button>
              <Link to={`/app/people/${b.id}`} className={s.open} aria-label={`Open ${p.name}'s page`} tabIndex={-1}>
                <Icon name="eye" size={18} />
              </Link>
              {c && (c.sources > 0 || c.hints > 0 || c.photos > 0) ? (
                <span className={s.badges} aria-hidden="true">
                  {c.hints > 0 ? (
                    <span className={s.badge} data-tone="hint">
                      <Icon name="flag" size={11} />
                      {c.hints}
                    </span>
                  ) : null}
                  {c.sources > 0 ? (
                    <span className={s.badge}>
                      <Icon name="file" size={11} />
                      {c.sources}
                    </span>
                  ) : null}
                  {c.photos > 0 ? (
                    <span className={s.badge}>
                      <Icon name="image" size={11} />
                      {c.photos}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </li>
          );
        })}
        {canEdit
          ? inView(layout.slots, rect).map((sl) => (
              <li key={sl.key} className={s.item} style={cssVars({ '--ix': `${sl.x}px`, '--iy': `${sl.y}px` })}>
                <button type="button" className={s.slot} data-key={sl.key} tabIndex={-1} onClick={() => onSlot(sl.of, sl.role)}>
                  {`+ Add ${sl.role}`}
                  <VisuallyHidden>{` of ${g.people.get(sl.of)?.name ?? ''}`}</VisuallyHidden>
                </button>
              </li>
            ))
          : null}
      </ul>
      {inView(layout.mores, rect).map((m) => {
        const name = g.people.get(m.id)?.name ?? '';
        return (
          <button
            key={`more-${m.key}`}
            type="button"
            className={s.more}
            style={cssVars({ '--mx': `${m.x}px`, '--my': `${m.y}px` })}
            aria-expanded={m.open}
            aria-label={m.open ? `Fold away the family past ${name}` : `Show more of the family past ${name}`}
            tabIndex={-1}
            onClick={() => onMore(m.key, m.open)}
          >
            <span>
              <Icon name={m.open ? 'x' : 'plus'} size={14} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Type a name, pick from the list, and the tree glides to them. */
function FindPerson({
  people: list,
  onPick,
}: {
  people: readonly { id: string; name: string; born: string; masked: boolean }[];
  onPick: (id: string) => void;
}): ReactNode {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const id = useId();
  const word = text.trim().toLowerCase();
  const hits = word ? list.filter((p) => !p.masked && p.name.toLowerCase().includes(word)).slice(0, 8) : [];
  const pick = (pid: string): void => {
    onPick(pid);
    setText('');
    setOpen(false);
  };
  return (
    <div className={s.find}>
      <input
        type="search"
        role="combobox"
        aria-label="Find a person in the tree"
        placeholder="Find a person in the tree"
        aria-expanded={open && hits.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && hits[at] ? `${id}-${at}` : undefined}
        value={text}
        maxLength={100}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setAt(0);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAt((n) => Math.min(hits.length - 1, n + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAt((n) => Math.max(0, n - 1));
          } else if (e.key === 'Enter') {
            const h = hits[at];
            if (h) {
              e.preventDefault();
              pick(h.id);
            }
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && hits.length > 0 ? (
        <ul className={s.options} role="listbox" id={`${id}-list`} aria-label="People found">
          {hits.map((p, i) => (
            <li
              key={p.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === at}
              className={s.option}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p.id);
              }}
            >
              <span>{p.name}</span>
              <small>{p.born}</small>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
