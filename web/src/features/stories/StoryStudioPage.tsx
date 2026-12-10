import { useId, useState, type SyntheticEvent, type ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { ErrorState } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import { VisuallyHidden } from '../../ui/VisuallyHidden.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { useAccess } from '../roots/access.ts';
import { Denied, DiaryButton, RootsNav, SampleStrip, pageById } from '../roots/kit.tsx';
import { PICTURES } from '../roots/pictures.ts';
import k from '../roots/Roots.module.css';
import {
  FORMATS,
  PLAIN,
  RECORDS,
  STORIES,
  TAG_WORDS,
  mmss,
  recordOf,
  scriptOf,
  understand,
  type Edit,
  type Format,
  type Line,
  type Source,
  type Story,
} from './sample.ts';
import s from './Stories.module.css';

const page = pageById('stories');
const TONE = { rec: 'ok', mem: 'amber', ctx: 'teal' } as const;
const CHIPS: readonly string[] = ['Make it shorter', 'Only facts', 'Less formal', 'For my grandchildren', 'Remove living people', 'Undo'];

const picOf = (id: string): string | null => {
  const key = recordOf(id)?.pic;
  return key ? PICTURES[key].src : null;
};

function Storyboard({ lines }: { lines: readonly Line[] }): ReactNode {
  return (
    <>
      <ol className={s.frames} aria-label="Scenes of the film">
        {lines.map(([text, , src], i) => {
          const pic = picOf(src);
          return (
            <li key={`${i}-${text}`}>
              <figure className={s.frame}>
                {pic ? (
                  <img src={pic} alt="" />
                ) : (
                  <span className={s.noimg}>
                    <Icon name={recordOf(src)?.icon ?? 'file'} size={26} />
                  </span>
                )}
                <figcaption>
                  <p>
                    <b>{i + 1}.</b> {text}
                  </p>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ol>
      <NotConnected title="Making the film: not connected">
        No film engine is switched on, so no film is made. This storyboard shows the scenes it would use and the lines it would say. A real
        film would use a voice labelled “AI narrator” and list its sources at the end.
      </NotConnected>
    </>
  );
}

function Podcast({ lines, story }: { lines: readonly Line[]; story: Story }): ReactNode {
  return (
    <>
      <p className={s.small}>
        {story.who} · {lines.length} segments
      </p>
      <ol className={s.script} aria-label="Segments of the episode">
        {lines.map(([text, tag, src, sec], i) => (
          <li key={`${i}-${text}`} className={`${s.line} ${s[tag]}`}>
            <p>{text}</p>
            <span className={s.small}>
              {sec !== undefined ? `Clip from ${recordOf(src)?.name ?? 'a tape'} at ${mmss(sec)}` : 'Read by the narrator'}
            </span>
          </li>
        ))}
      </ol>
      <NotConnected title="Narrator voice and sound: not connected">
        Nothing is spoken yet. A real episode would play your own tape clips and a narrator labelled “AI narrator”. Families who have died
        are never given a cloned voice.
      </NotConnected>
    </>
  );
}

function Book({ lines, story }: { lines: readonly Line[]; story: Story }): ReactNode {
  const first = lines[0];
  const pic = first ? picOf(first[2]) : null;
  return (
    <>
      <div className={s.spread} aria-label="The first two pages of the book">
        <div className={s.page}>
          <span className={s.small}>{story.who}</span>
          <h3>{story.name}</h3>
          {lines.slice(0, 3).map(([text]) => (
            <p key={text}>{text}</p>
          ))}
        </div>
        <div className={s.page}>
          {pic ? <img src={pic} alt="" /> : <Icon name="book" size={40} />}
          <p className={s.small}>A printed code here would play the tape or film. Not connected.</p>
        </div>
      </div>
      <NotConnected title="Printing and files: not connected">
        The book is not laid out or printed from here. What you can do now is look at the draft, and save it to your diary or to{' '}
        <Link to="/app/export">Export everything</Link>.
      </NotConnected>
    </>
  );
}

function Kids({ lines }: { lines: readonly Line[] }): ReactNode {
  const [at, setAt] = useState(0);
  const n = Math.max(1, lines.length);
  const i = Math.min(at, n - 1);
  const line = lines[i];
  const pic = line ? picOf(line[2]) : null;
  return (
    <div className={s.kids}>
      {pic ? <img src={pic} alt="" /> : null}
      <p>{line ? line[0].replace(/^“|”$/g, '') : ''}</p>
      <div className={s.pager}>
        <Button variant="ghost" size="sm" icon="chev" iconMotion="none" onClick={() => setAt((i + n - 1) % n)} aria-label="Previous page">
          Back
        </Button>
        <span className={s.small}>
          Page {i + 1} of {n}
        </span>
        <Button variant="ghost" size="sm" onClick={() => setAt((i + 1) % n)} aria-label="Next page">
          Next
        </Button>
      </div>
    </div>
  );
}

function ShareCard({ lines }: { lines: readonly Line[] }): ReactNode {
  const first = lines[0];
  if (!first) return null;
  const pic = picOf(first[2]);
  return (
    <div className={s.card}>
      {pic ? <img src={pic} alt="" /> : null}
      <div>
        <span className={s.small}>ON THIS DAY · THE WALSH FAMILY</span>
        <b>{first[0]}</b>
        <span className={s.small}>Source: {recordOf(first[2])?.name}</span>
      </div>
    </div>
  );
}

function RecordsUsed({
  used,
  focus,
  onFocus,
}: {
  used: ReadonlySet<string>;
  focus: string | null;
  onFocus: (id: string) => void;
}): ReactNode {
  const cols: readonly Column<Source>[] = [
    {
      id: 'n',
      header: 'Record',
      cell: (r) => (
        <span className={k.row}>
          <Icon name={r.icon} size={16} />
          {r.name}
        </span>
      ),
      sortValue: (r) => r.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'w', header: 'Date', cell: (r) => r.when, sortValue: (r) => r.when },
    {
      id: 'u',
      header: 'In this story',
      cell: (r) => <Chip tone={used.has(r.id) ? 'ok' : 'neutral'}>{used.has(r.id) ? 'Used' : 'Not used'}</Chip>,
      sortValue: (r) => (used.has(r.id) ? 0 : 1),
      sortWords: ['used first', 'unused first'],
    },
  ];
  return (
    <Collection<Source>
      id="story-records"
      label="Records used"
      items={RECORDS}
      defaultView="table"
      mirrorUrl={false}
      getKey={(r) => r.id}
      getLabel={(r) => r.name}
      columns={cols}
      onOpen={(r) => onFocus(r.id)}
      renderCard={(r) => (
        <CollectionCard
          title={r.name}
          icon={r.icon}
          picture={r.pic ? PICTURES[r.pic].src : null}
          facts={[r.kind, r.when]}
          badge={used.has(r.id) ? <Chip tone="ok">Used</Chip> : undefined}
        />
      )}
      renderThumb={(r) => (
        <CollectionThumb
          caption={`${r.name}${focus === r.id ? ' (chosen)' : ''}`}
          icon={r.icon}
          picture={r.pic ? PICTURES[r.pic].src : null}
          badge={used.has(r.id) ? <Chip tone="ok">Used</Chip> : undefined}
        />
      )}
    />
  );
}

/** Story studio: pick a story, see which records back it, check every line, choose a form. The stories are prepared examples. */
export function StoryStudioPage(): ReactNode {
  const { loading, error, reload, may, pages } = useAccess();
  const [cur, setCur] = useState('life');
  const [fmt, setFmt] = useState<Format | null>(null);
  const [edit, setEdit] = useState<Edit>(PLAIN);
  const [focus, setFocus] = useState<string | null>(null);
  const [said, setSaid] = useState<{ text: string; help: boolean } | null>(null);
  const [typed, setTyped] = useState('');
  const askId = useId();
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageHeader title="Story studio" sub="Opening" />;
  const formats = FORMATS.filter((f) => f.tools.some(may));
  if (!formats.length && !page.tools.some(may)) return <Denied page={page} />;
  const story = STORIES.find((x) => x.id === cur) ?? STORIES[0];
  if (!story) return null;
  const mine = formats.length ? formats : FORMATS;
  const shown: Format = mine.some((f) => f.id === (fmt ?? story.fmt)) ? (fmt ?? story.fmt) : (mine[0]?.id ?? 'film');
  const lines = scriptOf(story, edit);
  const used = new Set(story.lines.map((l) => l[2]));
  const counts = {
    rec: lines.filter((l) => l[1] === 'rec').length,
    mem: lines.filter((l) => l[1] === 'mem').length,
    ctx: lines.filter((l) => l[1] === 'ctx').length,
  };
  const pct = Math.round((used.size / RECORDS.length) * 100);
  const chosen = focus ? recordOf(focus) : undefined;

  const choose = (x: Story): void => {
    setCur(x.id);
    setFmt(null);
    setEdit(PLAIN);
    setFocus(null);
    setSaid(null);
  };
  const ask = (q: string): void => {
    const r = understand(q);
    if (r.kind === 'edit') setEdit((e) => ({ ...e, ...r.patch }));
    if (r.kind === 'reset') setEdit(PLAIN);
    if (r.kind === 'format') {
      if (mine.some((f) => f.id === r.format)) setFmt(r.format);
      else return setSaid({ text: 'That form is not turned on for your role.', help: true });
    }
    setSaid({ text: r.said, help: r.kind === 'help' });
  };
  const submit = (e: SyntheticEvent): void => {
    e.preventDefault();
    ask(typed);
  };
  const cols: readonly Column<Story>[] = [
    {
      id: 'n',
      header: 'Story',
      cell: (x) => (
        <span className={k.row}>
          <Icon name={x.icon} size={16} />
          <b>{x.name}</b>
          {x.id === cur ? <Chip tone="teal">Chosen</Chip> : null}
        </span>
      ),
      sortValue: (x) => x.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'w', header: 'About', cell: (x) => x.about },
    { id: 'f', header: 'Made as', cell: (x) => FORMATS.find((f) => f.id === x.fmt)?.label ?? '', sortValue: (x) => x.fmt },
  ];
  const draft = lines.map(([t]) => t).join(' ');

  return (
    <div className={k.stack}>
      <PageHeader
        title="Story studio"
        sub="Pick a story, see which records it uses, check every line, then choose a film, podcast, book, children’s book or share card."
        actions={
          <span className={k.row}>
            <Link className={k.navLink} to="/app/export">
              Export
            </Link>
            <Link className={k.navLink} to="/app/share">
              Share
            </Link>
          </span>
        }
      />
      <SampleStrip>
        These stories are prepared examples about a made-up family. They are not made from your files, and every line says where it came
        from.
      </SampleStrip>
      <div className={s.layout}>
        <section className={k.panel} aria-labelledby="st-pick">
          <h2 id="st-pick">1. Choose a story</h2>
          <Collection<Story>
            id="story-types"
            label="Stories"
            items={STORIES}
            defaultView="table"
            mirrorUrl={false}
            getKey={(x) => x.id}
            getLabel={(x) => x.name}
            columns={cols}
            onOpen={choose}
            renderCard={(x) => (
              <CollectionCard
                title={x.name}
                icon={x.icon}
                facts={[x.about]}
                badge={x.id === cur ? <Chip tone="teal">Chosen</Chip> : undefined}
              />
            )}
            renderThumb={(x) => (
              <CollectionThumb caption={x.name} icon={x.icon} badge={x.id === cur ? <Chip tone="teal">Chosen</Chip> : undefined} />
            )}
          />
        </section>
        <section className={k.panel} aria-labelledby="st-check">
          <div className={s.head}>
            <div>
              <span className={s.small}>{story.who}</span>
              <h2 id="st-check">2. Check the script: {story.name}</h2>
            </div>
            <Chip tone="amber" icon="sparkle">
              AI draft · you decide
            </Chip>
          </div>
          <p className={s.small}>
            <Chip tone="ok">From a record</Chip> <Chip tone="amber">Family memory</Chip> <Chip tone="teal">Historical background</Chip>
          </p>
          <ol className={s.script} aria-label="The script">
            {lines.map(([text, tag, src, sec], i) => (
              <li
                key={`${cur}-${i}-${text}`}
                className={`${s.line} ${s[tag]}`}
                data-hit={focus === src}
                data-dim={focus !== null && focus !== src}
              >
                <Chip tone={TONE[tag]}>{TAG_WORDS[tag]}</Chip>
                <p>{text}</p>
                <Button variant="quiet" size="sm" icon={recordOf(src)?.icon ?? 'file'} onClick={() => setFocus(focus === src ? null : src)}>
                  {recordOf(src)?.name ?? 'Record'}
                  {sec !== undefined ? ` · ${mmss(sec)}` : ''}
                </Button>
              </li>
            ))}
          </ol>
          {chosen ? (
            <p className={s.focus} role="status">
              <b>{chosen.name}</b> · {chosen.when} · {chosen.kind}. This is an example record, so it does not open. In your own space it
              would open at the exact place the line uses.
            </p>
          ) : null}
          <form className={s.ask} onSubmit={submit}>
            <label className={s.askBox} htmlFor={askId}>
              <VisuallyHidden>Change the story</VisuallyHidden>
              <input
                id={askId}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Type a change: “make it shorter”…"
                maxLength={200}
              />
            </label>
            <Button type="submit" icon="wand">
              Change it
            </Button>
          </form>
          <div className={s.chips}>
            {CHIPS.map((c) => (
              <Chip
                key={c}
                onClick={() => {
                  setTyped(c);
                  ask(c);
                }}
              >
                {c}
              </Chip>
            ))}
          </div>
          <p className={s.small}>Speaking a change is not connected yet. Type it, or press a button.</p>
          {said ? (
            <p className={s.said} data-help={said.help} role="status">
              {said.text}
            </p>
          ) : null}
          <div className={s.cov}>
            <div className={k.between}>
              <b>
                Uses {used.size} of {RECORDS.length} records
              </b>
              <span className={s.small}>{pct}%</span>
            </div>
            <span className={k.bar} style={cssVars({ '--w': `${pct}%` })}>
              <i />
            </span>
            <p className={k.row}>
              <Chip tone="ok">{counts.rec} from records</Chip>
              <Chip tone="amber">{counts.mem} family memory</Chip>
              <Chip tone="teal">{counts.ctx} background</Chip>
            </p>
            {story.gaps.length ? (
              <>
                <b className={s.small}>GAPS</b>
                <ul className={s.gaps}>
                  {story.gaps.map((g) => (
                    <li key={g}>
                      <Link to="/app/research">
                        <Icon name="search" size={14} />
                        {g}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
          <p>
            <DiaryButton
              title={`Story draft: ${story.name} (AI draft)`}
              why={`${story.who}. ${draft}`}
              label="Save this draft to my diary"
            />
          </p>
        </section>
        <section className={`${k.panel} ${s.wide}`} aria-labelledby="st-form">
          <h2 id="st-form">3. Choose how to tell it</h2>
          <Tabs
            items={mine.map((f) => ({ id: f.id, label: f.label, icon: f.icon }))}
            value={shown}
            onChange={(v) => setFmt(mine.find((f) => f.id === v)?.id ?? null)}
            label="How to tell it"
            idBase="stfmt"
          />
          <div role="tabpanel" aria-labelledby={`stfmt-tab-${shown}`}>
            {shown === 'film' ? <Storyboard lines={lines} /> : null}
            {shown === 'podcast' ? <Podcast lines={lines} story={story} /> : null}
            {shown === 'book' ? <Book lines={lines} story={story} /> : null}
            {shown === 'kids' ? <Kids key={`${cur}-${lines.length}`} lines={lines} /> : null}
            {shown === 'social' ? <ShareCard lines={lines} /> : null}
          </div>
        </section>
        <section className={`${k.panel} ${s.wide}`} aria-labelledby="st-recs">
          <div className={k.between}>
            <h2 id="st-recs">Records used · press one to see its lines</h2>
            <Chip tone="amber">Sample</Chip>
          </div>
          <RecordsUsed used={used} focus={focus} onFocus={(id) => setFocus(focus === id ? null : id)} />
          <NotConnected title="Stories from your own records: not connected">
            Building a story from your own library needs the story engine, which is not switched on. Your own files are in{' '}
            <Link to="/app/library">your library</Link>.
          </NotConnected>
        </section>
      </div>
      <RootsNav current="stories" pages={pages} />
    </div>
  );
}
