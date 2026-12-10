import type { ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { ErrorState } from '../../ui.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Waveform } from '../../motion/index.ts';
import { useAccess } from '../roots/access.ts';
import { Denied, RootsNav, SampleStrip, pageById } from '../roots/kit.tsx';
import { PICTURES } from '../roots/pictures.ts';
import k from '../roots/Roots.module.css';
import p from './Phone.module.css';

const page = pageById('phone-capture');
const PEAKS: readonly number[] = [0.2, 0.5, 0.35, 0.7, 0.3, 0.6, 0.45, 0.8, 0.4, 0.55, 0.3, 0.65, 0.25, 0.5, 0.7, 0.35];

interface Tool {
  n: number;
  id: string;
  name: string;
  icon: IconName;
  about: string;
  /** The real screen for this tool in this app, when there is one. */
  to?: string;
}
const TOOLS: readonly Tool[] = [
  {
    n: 9,
    id: 'book',
    name: 'Whole-book capture',
    icon: 'book',
    about: 'Turn the pages and say “next”. Every page is flattened and filed.',
  },
  {
    n: 3,
    id: 'stone',
    name: 'Headstone reader',
    icon: 'pin',
    about: 'Take the photo here. Reading the worn words is not connected.',
    to: '/app/headstone',
  },
  {
    n: 6,
    id: 'talk',
    name: 'Family interview',
    icon: 'mic',
    about: 'Record a story with a question to start. Writing it down is not connected.',
    to: '/app/record-story',
  },
  { n: 2, id: 'coach', name: 'Scan coach', icon: 'zoom', about: 'Simple live help for sharp, glare-free scans.', to: '/app/scan' },
];

function Phone({ tool, children }: { tool: Tool; children: ReactNode }): ReactNode {
  return (
    <figure className={p.phone}>
      <div className={p.screen}>{children}</div>
      <figcaption>
        <b>{tool.name}</b>
        <span>{tool.about}</span>
      </figcaption>
    </figure>
  );
}

function Screen({ id }: { id: string }): ReactNode {
  switch (id) {
    case 'book':
      return (
        <>
          <img src={PICTURES.census.src} alt="" />
          <span className={p.top}>
            <span>Book 4</span>
            <span>Page 112</span>
          </span>
          <span className={p.say}>
            <span>“Next page.”</span>
            <span>“Flatten.”</span>
            <span>“Save as Book 4, page 112.”</span>
          </span>
        </>
      );
    case 'stone':
      return (
        <>
          <span className={p.stoneBg}>
            <Icon name="pin" size={34} />
          </span>
          <span className={p.sheet}>
            <b>Example reading</b>
            <span>Name: (read from the stone)</span>
            <span>Dates: (read from the stone)</span>
            <span>Place: (from the phone’s location, if you allow it)</span>
            <span>Worn lines are marked to check</span>
          </span>
        </>
      );
    case 'talk':
      return (
        <span className={p.talk}>
          <small>Question 3 of 12</small>
          <b>What do you remember about the family store?</b>
          <span className={p.mic}>
            <Icon name="mic" size={26} />
          </span>
          <Waveform label="A voice being recorded (example)" peaks={PEAKS} />
          <span className={p.said}>“Mother ran the counter. Father did the deliveries with a horse called Captain…”</span>
        </span>
      );
    default:
      return (
        <>
          <img src={PICTURES.postcard.src} alt="" />
          <span className={p.tags}>
            <span>Straighten</span>
            <span>Move away from light</span>
            <span>Perfect</span>
          </span>
        </>
      );
  }
}

/** The tool’s page (what it needs, who may use it) and, where the screen is built, a link to use it. */
function Open({ t }: { t: Tool }): ReactNode {
  return (
    <>
      {t.to ? <Link to={t.to}>Use {t.name} now</Link> : null}
      {t.to ? ' · ' : null}
      <Link to={`/app/tools/${t.n}`}>Open {t.name}</Link>
    </>
  );
}

/** Phone capture: what the phone app does, as prepared pictures, with a link to each real tool screen. */
export function PhoneCapturePage(): ReactNode {
  const { loading, error, reload, may, pages } = useAccess();
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageHeader title="Phone capture" sub="Opening" />;
  const tools = TOOLS.filter((t) => may(t.n));
  if (!tools.length) return <Denied page={page} />;
  const cols: readonly Column<Tool>[] = [
    {
      id: 'n',
      header: 'Phone tool',
      cell: (t) => (
        <span className={k.row}>
          <Icon name={t.icon} size={16} />
          <b>{t.name}</b>
        </span>
      ),
      sortValue: (t) => t.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'a', header: 'What it does', cell: (t) => t.about },
    { id: 's', header: 'In this app', cell: (t) => (t.to ? <Chip tone="ok">Working</Chip> : <Chip tone="amber">Preview</Chip>) },
    { id: 'o', header: 'Open', cell: (t) => <Open t={t} /> },
  ];
  return (
    <div className={k.stack}>
      <PageHeader
        title="Phone capture"
        sub="Scan books, headstones and letters, and record family stories, with your phone."
        actions={
          <Chip tone="amber" icon="sparkle">
            Preview
          </Chip>
        }
      />
      <SampleStrip ai={false}>
        The phone screens below are prepared pictures of what the phone app would show. Nothing is read from a photo here.
      </SampleStrip>
      <ul className={p.phones} aria-label="The phone app">
        {tools.map((t) => (
          <li key={t.id}>
            <Phone tool={t}>
              <Screen id={t.id} />
            </Phone>
          </li>
        ))}
      </ul>
      <NotConnected title="The phone app: not connected">
        The phone app is not published yet, so there is nothing to install and no code to scan. Until then Scan a page, Read a headstone and
        Record a story work in your phone’s browser, with its camera and microphone, and the page asks before it uses either. Reading what
        was scanned, photographed or said is not connected.
      </NotConnected>
      <section className={k.panel} aria-labelledby="pc-tools">
        <h2 id="pc-tools">Phone tools you can open</h2>
        <Collection<Tool>
          id="phone-tools"
          label="Phone tools"
          items={tools}
          defaultView="table"
          mirrorUrl={false}
          getKey={(t) => t.id}
          getLabel={(t) => t.name}
          columns={cols}
          renderCard={(t) => <CollectionCard title={t.name} icon={t.icon} facts={[t.about]} actions={<Open t={t} />} />}
          renderThumb={(t) => <CollectionThumb caption={t.name} icon={t.icon} />}
        />
      </section>
      <RootsNav current="phone-capture" pages={pages} />
    </div>
  );
}
