// The landing page ("/"): the approved look (actigen-landing-v2), then a detailed page below it.
// Every claim is taken from the canvas boards (S1, S4 and the S11 feature pages) in the canvas's own words; no figures, no names of customers or providers.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import '../landing.css';
import { Link } from '../router.tsx';
import { useToast } from '../ui.tsx';

const P = '/landing/';
/** Style values for the page's own custom properties (--p, --i, --d, --w, --h, --k). */
const sv = (o: Record<string, string | number>): CSSProperties => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)]));
const Arrow = (): ReactNode => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
const Tick = (): ReactNode => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12l5 5 9-11" />
  </svg>
);
const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const to = (id: string): void => document.getElementById(id)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
const Jump = ({ id, children, className }: { id: string; children: ReactNode; className?: string }): ReactNode => (
  <a
    href={`#${id}`}
    className={className}
    onClick={(e) => {
      e.preventDefault();
      to(id);
    }}
  >
    {children}
  </a>
);

/** The before and after picture: drag, arrow keys, and one gentle sweep the first time it is seen. */
function Slider(): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(50);
  const busy = useRef(false);
  const set = (x: number): void => setP(Math.max(0, Math.min(100, x)));
  const from = (e: PointerEvent): void => {
    const r = box.current?.getBoundingClientRect();
    if (r) set(((e.clientX - r.left) / r.width) * 100);
  };
  useEffect(() => {
    const el = box.current;
    if (!el || reduced()) return;
    const io = new IntersectionObserver(
      (es) => {
        if (!es[0]?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const keys: [number, number][] = [
          [0, 50],
          [0.35, 80],
          [0.7, 24],
          [1, 54],
        ];
        const tick = (now: number): void => {
          if (busy.current) return;
          const t = Math.min((now - t0) / 2600, 1);
          let k = 1;
          while (k < 3 && t > (keys[k]?.[0] ?? 1)) k++;
          const a = keys[k - 1] ?? [0, 50];
          const b = keys[k] ?? [1, 54];
          let u = (t - a[0]) / (b[0] - a[0]);
          u = u * u * (3 - 2 * u);
          set(a[1] + (b[1] - a[1]) * u);
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const key = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') busy.current = true; // a person has taken over: the sweep stops
    if (e.key === 'ArrowLeft') set(p - 4);
    if (e.key === 'ArrowRight') set(p + 4);
  };
  return (
    <div
      ref={box}
      className="l-cmp"
      style={sv({ '--p': `${p}%` })}
      role="slider"
      tabIndex={0}
      aria-label="Compare the original with the restored picture"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p)}
      onPointerDown={(e) => {
        busy.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        from(e);
      }}
      onPointerMove={(e) => {
        if (busy.current && (e.buttons || e.pointerType === 'touch')) from(e);
      }}
      onPointerUp={() => {
        busy.current = false;
      }}
      onKeyDown={key}
    >
      <img src={`${P}lady_fixed.webp`} alt="Restored portrait of a woman in a feathered hat" />
      <img className="l-before" src={`${P}lady_dust.webp`} alt="" aria-hidden="true" />
      <div className="l-bar" />
      <div className="l-knob">
        <svg {...svgProps} strokeWidth={2.4}>
          <path d="M9 7l-5 5 5 5M15 7l5 5-5 5" />
        </svg>
      </div>
      <span className="l-tag l">Original</span>
      <span className="l-tag r">Restored with AI</span>
    </div>
  );
}

const WAVE = [30, 52, 70, 44, 80, 62, 38, 74, 56, 90, 48, 66, 34, 78, 58, 42, 84, 50, 68, 36, 60, 46, 72, 40, 54, 64, 32, 76, 52, 44];
const Wave = (): ReactNode => (
  <div className="l-wave" aria-hidden="true">
    {WAVE.map((h, k) => (
      <i key={k} style={sv({ '--h': `${h}%`, '--k': k })} />
    ))}
  </div>
);

interface Dive {
  id: string;
  eyebrow: string;
  title: string;
  lead: string;
  does: string[];
  gets: string[];
  never: string[];
  visual: ReactNode;
}
const Photo = ({ src, alt, cls }: { src: string; alt: string; cls?: string }): ReactNode => (
  <img className={cls} src={`${P}${src}`} alt={alt} loading="lazy" />
);

const DIVES: Dive[] = [
  {
    id: 'documents',
    eyebrow: 'Documents and handwriting',
    title: 'Turn a box of papers into words you can search.',
    lead: 'Letters, certificates, census pages, registers, newspapers, even a whole book.',
    does: [
      'Add a page, or scan one with your phone.',
      'Scan a whole book: turn the pages, and every page is taken, flattened and numbered.',
      'Pick the language and the old writing style.',
    ],
    gets: [
      'The writing read out, with the translation next to the original.',
      'A short summary, the facts and the dates, each tied to the place on the page.',
      'Hard words in plain English. Registers into a spreadsheet, the page look kept in Word, newspapers cut into articles.',
    ],
    never: [
      'Writing is never changed or guessed.',
      'Four ways to see where the AI may be wrong before you trust a page.',
      'The original is never touched.',
    ],
    visual: (
      <div className="l-pics docs">
        <Photo src="census.webp" alt="A scanned census page, with its text read out" />
        <Photo src="postcard.webp" alt="A postcard dated 28 October 1918" cls="over" />
      </div>
    ),
  },
  {
    id: 'photos',
    eyebrow: 'Photos and albums',
    title: 'Repair a photo. Keep the one you were given.',
    lead: 'Cut an album page into single photos, and keep the writing on the back with its photo.',
    does: [
      'Drop in a mixed pile of scans and they are sorted by what they are, in one pass.',
      'Cut an album page into single photos.',
      'Keep the writing on the back with its photo.',
    ],
    gets: [
      'Four photo tools, each showing before and after.',
      'A date from several clues. Every clue says why, and the date is a range.',
      'Albums, and the same person found across photos and films, only if you choose.',
    ],
    never: [
      'Faces are protected when a photo is repaired.',
      'The original is always kept.',
      'Anything made to look alive or new is labelled as AI, never presented as real.',
    ],
    visual: (
      <div className="l-pics trio">
        <Photo src="sisters.webp" alt="Two sisters in a photograph" />
        <Photo src="wedding.webp" alt="A wedding portrait" />
        <Photo src="soldier.webp" alt="A soldier in uniform" />
      </div>
    ),
  },
  {
    id: 'video',
    eyebrow: 'Video and film',
    title: 'Home movies you can scrub, search and name.',
    lead: 'Bring in a microfilm reel, or a tape or film that has already been turned into a file.',
    does: ['Bring in a microfilm reel, or a film that is already a file.', 'See where the film is damaged.'],
    gets: [
      'The picture fixed and made sharper.',
      'One timeline for scenes, people, writing and objects.',
      'A plain description of each scene.',
    ],
    never: ['Original kept, always.', 'AI work is labelled.'],
    visual: (
      <div className="l-pics trio film">
        <Photo src="home1946.webp" alt="A home film frame from 1946" />
        <Photo src="picnic1946.webp" alt="A picnic, 1946" />
        <Photo src="mother.webp" alt="A mother with her child" />
      </div>
    ),
  },
  {
    id: 'audio',
    eyebrow: 'Audio and tapes',
    title: 'Tapes written out, with who said what.',
    lead: 'Record with a phone or laptop. Questions are suggestions, you can skip any.',
    does: [
      'Record a family interview, or bring in a tape that has already been turned into a file.',
      'Listen before and after a repair, and keep what you like.',
    ],
    gets: [
      'Words, speakers, names, places and sounds from one recording, all linked back to the moment they happen.',
      'A tape that runs fast or slow fixed, and clicks and gaps removed.',
    ],
    never: ['Your original recording is kept.', 'Real voices stay real.'],
    visual: (
      <div className="l-card-vis">
        <b>Aunt Peg talks about the crossing</b>
        <span>Sample recording</span>
        <Wave />
      </div>
    ),
  },
  {
    id: 'tree',
    eyebrow: 'Family tree and timeline',
    title: 'Who is who, and when it all happened.',
    lead: 'Everyone in one tree, with the record behind every link and hints for what to check next.',
    does: ['Build the tree from records and from your voice.', 'Add places and dates from your own files.'],
    gets: [
      'Everyone in one tree, with the record behind every link.',
      'Hints for what to check next.',
      'A timeline of every dated thing, and every place from your records on a map.',
    ],
    never: ['You approve each person.', 'Nothing is a fact until you say so.'],
    visual: (
      <div className="l-card-vis">
        <svg viewBox="0 0 260 78" aria-hidden="true">
          <g stroke="#c9d8d4" strokeWidth="2" fill="none">
            <path d="M40 14h60M70 14v14M70 28h-30M70 28h60" />
          </g>
          <g fill="var(--teal)">
            <circle cx="40" cy="14" r="7" />
            <circle cx="100" cy="14" r="7" />
          </g>
          <g stroke="#c9d8d4" strokeWidth="2">
            <path d="M10 62h240" />
          </g>
          <g fill="var(--teal)">
            <circle cx="30" cy="62" r="6" />
            <circle cx="100" cy="62" r="6" />
            <circle cx="170" cy="62" r="6" fill="#a8630d" />
            <circle cx="232" cy="62" r="6" />
          </g>
        </svg>
        <span>The Walsh and Adams families (sample)</span>
      </div>
    ),
  },
  {
    id: 'search',
    eyebrow: 'Search and ask',
    title: 'Ask in your own words.',
    lead: 'Plain questions. Every answer shows where it came from.',
    does: ['Type a plain question about your family.', 'Or search by words.'],
    gets: [
      'An answer that shows where it came from.',
      'Results that say why they matched.',
      'A story drafted from your own files, with every line showing its source.',
    ],
    never: ['An answer is never shown without its source.', 'Nothing is a fact until you say so.'],
    visual: (
      <div className="l-card-vis ask">
        <div className="l-ask">Where did Mary live in 1900?</div>
        <div className="l-ans">
          <mark>Adams County</mark>, in the 1900 census, line 14.
          <br />
          <span className="l-chip">Source: page 3</span>
        </div>
      </div>
    ),
  },
];

const FAQ: [string, string][] = [
  ['Is my original ever changed?', 'No. Every repair is a copy. The first scan stays as you gave it, and the original is one tap away.'],
  [
    'How do I know what the AI did?',
    'Restored, translated or summarised results say so, in plain words, for example "Restored with AI" or "Short summary, written by AI". Nothing is a fact until you say so.',
  ],
  ['Is the AI working in this version?', 'Not yet. The AI steps are not connected, so the tools show what each one will do.'],
  [
    'Who can see my family?',
    'Only the people you share with. Anyone marked as living shows as Private to everyone you share with, and you can take access away at any time.',
  ],
  [
    'Does it name the people in my photos?',
    'Only with your permission. Face grouping is off until you turn it on, and it is always your choice.',
  ],
  [
    'Can I check what was read from a page?',
    'Yes. There are four ways to see where the AI may be wrong before you trust a page, and the reading shows how sure it is.',
  ],
  [
    'Can it read old writing in another language?',
    'Pick the language and the old writing style, then read the translation next to the original.',
  ],
  ['How do I get my things out again?', 'There is one export of everything, and archive copies, so you can take it with you.'],
];

const TRUST: [string, string, string][] = [
  ['01', 'Your originals are never changed', 'Every repair is a copy. The first scan stays as you gave it.'],
  [
    '02',
    'AI work is labelled',
    'Restored, translated or summarised results say so, in plain words. An AI result is a draft until you check it.',
  ],
  [
    '03',
    'Faces are named only with permission',
    'Face grouping is off until you turn it on. Finding the same person across photos is always your choice.',
  ],
  ['04', 'Living people are hidden by default', 'Anyone marked as living shows as Private to everyone you share with.'],
  [
    '05',
    'You choose who sees what',
    'Share one photo or a whole album. Take access away at any time. A privacy blur is there when you need it.',
  ],
  ['06', 'Every change leaves a trail', 'A history of who did what can be checked, so you can see it is complete and unchanged.'],
];

const WAYS = [
  {
    name: 'Individuals',
    img: 'wedding.webp',
    alt: 'A wedding portrait',
    text: 'Your own papers, kept private and in order. A calm home with a few big buttons.',
    land: 'Simple home',
    has: [
      'Add anything',
      'Documents, Photos & albums, Videos and Audio',
      'Family tree and Timelines',
      'Ask & search',
      'Sharing and Credits & plan',
    ],
    cta: 'Start free',
  },
  {
    name: 'Enterprises',
    img: 'microfilm.webp',
    alt: 'Two people at a microfilm reader',
    text: 'Projects with their own fields and rules, review queues and exports for your teams.',
    land: 'Studio',
    has: ['Projects and workflows', 'Review queues and approvals', 'Roles and permissions', 'A history you can check', 'Exports'],
    cta: 'Talk to us',
  },
  {
    name: 'Archives',
    img: 'archive.webp',
    alt: 'Rolling shelves in an archive',
    text: 'From deposit to catalogue. Tune the restoration, check readings, publish with access rules.',
    land: 'Studio',
    has: [
      'Collections and the catalogue record',
      'Bulk status',
      'Restoration you can tune',
      'Readings to check',
      'Publishing with access rules',
    ],
    cta: 'Talk to us',
  },
];

export function Landing(): ReactNode {
  const toast = useToast();
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    document.title = 'ACTIGEN: everything you kept, read, restored and connected';
    const onScroll = (): void => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    // the logo film plays once, muted, and stays on its last frame (the poster is the same picture)
    const v = video.current;
    if (v && !reduced()) {
      v.muted = true;
      void v.play().catch(() => undefined);
    }
    // sections come in as they are scrolled to
    const els = [...(root.current?.querySelectorAll('[data-reveal]') ?? [])];
    let io: IntersectionObserver | null = null;
    if (reduced() || !('IntersectionObserver' in window)) els.forEach((e) => e.classList.add('l-in'));
    else {
      io = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('l-in');
              io?.unobserve(e.target);
            }
          }),
        { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
      );
      els.forEach((e) => io?.observe(e));
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      io?.disconnect();
    };
  }, []);
  const off = (what: string) => (): void => toast(`Not connected: ${what}.`);
  return (
    <div className="lp" ref={root}>
      <nav className={solid ? 'l-solid' : ''} id="nav">
        <div className="l-wrap">
          <Jump id="top">
            <img className="l-logo" src="/brand/actigen-logo-reversed.png" alt="ACTIGEN" />
          </Jump>
          <div className="l-links">
            <Jump id="how">How it works</Jump>
            <Jump id="what">What it does</Jump>
            <Jump id="who">Who it is for</Jump>
            <Jump id="trust">Trust</Jump>
            <Jump id="faq">FAQ</Jump>
            <Link to="/pricing">Pricing</Link>
          </div>
          <span className="l-spacer" />
          <Link className="l-signin" to="/signin">
            Sign in
          </Link>
          <Link className="l-btn l-blue" to="/signup">
            Start free
          </Link>
        </div>
      </nav>

      <main id="main">
        <header className="l-hero l-dark" id="top">
          <div className="l-stage" aria-hidden="true">
            <video ref={video} muted playsInline preload="none" poster={`${P}hero-poster.jpg`}>
              <source src={`${P}ACTIGEN_logo_animation.mp4`} type="video/mp4" />
            </video>
          </div>
          <div className="l-wrap l-grid">
            <div className="l-txt">
              <h1 className="l-t" style={sv({ '--i': 1 })}>
                Everything you kept, <em>read, restored</em> and connected.
              </h1>
              <p className="l-sub l-t" style={sv({ '--i': 2 })}>
                Add old letters, photos, tapes and films. ACTIGEN reads them, repairs them and links the people in them. You check the
                result. Nothing is a fact until you say so.
              </p>
              <div className="l-cta l-t" style={sv({ '--i': 3 })}>
                <Link className="l-btn l-blue" to="/signup">
                  Start free <Arrow />
                </Link>
                <Jump id="how" className="l-btn l-ghost">
                  See how it works
                </Jump>
              </div>
              <div className="l-chips l-t" style={sv({ '--i': 4 })}>
                <span>
                  <svg {...svgProps}>
                    <rect x="5" y="11" width="14" height="9" rx="2" />
                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                  </svg>
                  Your originals are never changed
                </span>
                <span>
                  <svg {...svgProps}>
                    <path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z" />
                  </svg>
                  AI work is always labelled
                </span>
              </div>
            </div>
          </div>
        </header>

        <section id="how">
          <div className="l-wrap">
            <div className="l-eyebrow" data-reveal>
              How it works
            </div>
            <h2 data-reveal style={sv({ '--d': '.05s' })}>
              Three steps. You stay in charge.
            </h2>
            <div className="l-steps">
              <div className="l-step" data-reveal>
                <div className="l-n">1</div>
                <h3>Upload anything</h3>
                <p>Drop in scans, phone photos, voice notes, old film. Single files or a whole box.</p>
                <div className="l-vis">
                  {[
                    ['letter_1918.pdf', '1.2 MB'],
                    ['wedding_scan.tif', '8.4 MB'],
                    ['grandad_tape.mp3', '21 MB'],
                    ['picnic_reel.mp4', '94 MB'],
                  ].map(([n, s]) => (
                    <div className="l-file" key={n}>
                      <span>{n}</span>
                      <b>{s}</b>
                    </div>
                  ))}
                </div>
              </div>
              <div className="l-step" data-reveal style={sv({ '--d': '.12s' })}>
                <div className="l-n">2</div>
                <h3>ACTIGEN reads, restores, organises</h3>
                <p>It reads the writing, repairs the picture, picks out people, places and dates. You watch it work.</p>
                <div className="l-vis">
                  <div className="l-prog">
                    <span>Reading</span>
                    <div className="l-bar">
                      <i style={sv({ '--w': '1' })} />
                    </div>
                    <span>Restoring</span>
                    <div className="l-bar">
                      <i className="l-run" style={sv({ '--w': '0.64' })} />
                    </div>
                    <span>Organising</span>
                    <div className="l-bar">
                      <i style={sv({ '--w': '0.18' })} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="l-step" data-reveal style={sv({ '--d': '.24s' })}>
                <div className="l-n">3</div>
                <h3>Explore and share</h3>
                <p>Search in plain words, open the family tree, follow the timeline, share with someone you choose.</p>
                <div className="l-vis">
                  <div className="l-ask">Where did Mary live in 1900?</div>
                  <div className="l-ans">
                    <mark>Adams County</mark>, in the 1900 census, line 14.
                    <br />
                    <span className="l-chip">Source: page 3</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="l-restore l-dark" id="restore">
          <div className="l-wrap l-cols">
            <div data-reveal>
              <div className="l-eyebrow">Restoration</div>
              <h2>See what was brought back, and what was not touched.</h2>
              <p className="l-lead">
                Drag across the print. The red spots are gone, the face is as it was. The original stays in the file, one tap away.
              </p>
              <ul className="l-checks">
                {['Spots and dust removed', 'Colour cast evened out', 'Writing is never changed or guessed', 'Original kept, always'].map(
                  (t) => (
                    <li key={t}>
                      <Tick />
                      {t}
                    </li>
                  ),
                )}
              </ul>
              <p className="l-note">Sample result. Public-domain portrait.</p>
            </div>
            <div data-reveal style={sv({ '--d': '.12s' })}>
              <Slider />
            </div>
          </div>
        </section>

        <section id="what">
          <div className="l-wrap">
            <div className="l-eyebrow" data-reveal>
              What it does
            </div>
            <h2 data-reveal style={sv({ '--d': '.05s' })}>
              Five ways to bring a box of papers to life.
            </h2>
            <div className="l-bento">
              <article className="l-cell l-c-doc" data-reveal>
                <h3>
                  <svg {...svgProps}>
                    <path d="M6 3h8l4 4v14H6z" />
                    <path d="M14 3v4h4" />
                  </svg>
                  Documents
                </h3>
                <p>Printed and handwritten pages become text you can search. Every word links back to where it sits on the page.</p>
                <img src={`${P}census.webp`} alt="A scanned census page, with its text read out" loading="lazy" />
              </article>
              <article className="l-cell l-c-photo" data-reveal style={sv({ '--d': '.1s' })}>
                <img src={`${P}sisters.webp`} alt="Two sisters in a photograph, repaired" loading="lazy" />
                <div className="l-in-t">
                  <h3>
                    <svg {...svgProps}>
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <circle cx="9" cy="11" r="2" />
                      <path d="M21 16l-5-5-8 8" />
                    </svg>
                    Photos and albums
                  </h3>
                  <p>Repair, group by person and place, and keep every original.</p>
                </div>
              </article>
              <article className="l-cell l-c-vid" data-reveal>
                <h3>
                  <svg {...svgProps}>
                    <rect x="3" y="6" width="13" height="12" rx="2" />
                    <path d="M16 10l5-3v10l-5-3z" />
                  </svg>
                  Video
                </h3>
                <p>Home movies you can scrub, search and name.</p>
                <div className="l-thumbs">
                  <img src={`${P}home1946.webp`} alt="" loading="lazy" />
                  <img src={`${P}picnic1946.webp`} alt="" loading="lazy" />
                  <img src={`${P}mother.webp`} alt="" loading="lazy" />
                </div>
              </article>
              <article className="l-cell l-c-aud" data-reveal style={sv({ '--d': '.08s' })}>
                <h3>
                  <svg {...svgProps}>
                    <rect x="9" y="3" width="6" height="11" rx="3" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                  </svg>
                  Audio
                </h3>
                <p>Tapes written out, with who said what.</p>
                <Wave />
              </article>
              <article className="l-cell l-c-tree" data-reveal style={sv({ '--d': '.16s' })}>
                <h3>
                  <svg {...svgProps}>
                    <circle cx="12" cy="5" r="2.5" />
                    <circle cx="5" cy="19" r="2.5" />
                    <circle cx="19" cy="19" r="2.5" />
                    <path d="M12 7.5V13M12 13l-6 4M12 13l6 4" />
                  </svg>
                  Tree and timeline
                </h3>
                <p>Who is who, and when it all happened.</p>
                <svg viewBox="0 0 260 78" aria-hidden="true">
                  <g stroke="#c9d8d4" strokeWidth="2" fill="none">
                    <path d="M40 14h60M70 14v14M70 28h-30M70 28h60" />
                  </g>
                  <g fill="var(--teal)">
                    <circle cx="40" cy="14" r="7" />
                    <circle cx="100" cy="14" r="7" />
                  </g>
                  <g stroke="#c9d8d4" strokeWidth="2">
                    <path d="M10 62h240" />
                  </g>
                  <g fill="var(--teal)">
                    <circle cx="30" cy="62" r="6" />
                    <circle cx="100" cy="62" r="6" />
                    <circle cx="170" cy="62" r="6" fill="#a8630d" />
                    <circle cx="232" cy="62" r="6" />
                  </g>
                </svg>
              </article>
            </div>
          </div>
        </section>

        <section className="l-intro" id="detail">
          <div className="l-wrap">
            <div className="l-eyebrow" data-reveal>
              In detail
            </div>
            <h2 data-reveal style={sv({ '--d': '.05s' })}>
              What each kind of paper gets.
            </h2>
            <p className="l-lead" data-reveal style={sv({ '--d': '.1s' })}>
              AI is not connected yet in this version. Each tool below shows what it will do, the way it is drawn in the app.
            </p>
          </div>
        </section>

        {DIVES.map((d, i) => (
          <section className={`l-dive${i % 2 ? ' flip' : ''}`} id={d.id} key={d.id}>
            <div className="l-wrap l-dive-grid">
              <div className="l-dive-txt" data-reveal>
                <div className="l-eyebrow">{d.eyebrow}</div>
                <h2>{d.title}</h2>
                <p className="l-lead">{d.lead}</p>
                <dl className="l-dl">
                  {(
                    [
                      ['What you do', d.does],
                      ['What you get', d.gets],
                      ['What is never changed', d.never],
                    ] as const
                  ).map(([k, list]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>
                        <ul>
                          {list.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="l-dive-vis" data-reveal style={sv({ '--d': '.12s' })}>
                {d.visual}
                <p className="l-cap">Sample content</p>
              </div>
            </div>
          </section>
        ))}

        <section id="who">
          <div className="l-wrap">
            <div className="l-eyebrow" data-reveal>
              Who it is for
            </div>
            <h2 data-reveal style={sv({ '--d': '.05s' })}>
              One platform, three ways in.
            </h2>
            <div className="l-ways">
              {WAYS.map((w, i) => (
                <div className="l-way" key={w.name} data-reveal style={sv({ '--d': `${i * 0.1}s` })}>
                  <div className="l-ph">
                    <img src={`${P}${w.img}`} alt={w.alt} loading="lazy" />
                  </div>
                  <div className="l-bd">
                    <h3>{w.name}</h3>
                    <p>{w.text}</p>
                    <div className="l-has">
                      <b>Includes</b>
                      <ul>
                        {w.has.map((h) => (
                          <li key={h}>{h}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="l-land">
                      <span>
                        After sign-in you land on <b>{w.land}</b>
                      </span>
                      {w.cta === 'Start free' ? (
                        <Link className="l-btn l-teal" to="/signup" style={{ padding: '11px 18px', fontSize: 14 }}>
                          Start free
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="l-btn l-line"
                          style={{ padding: '11px 18px', fontSize: 14 }}
                          onClick={off('the contact form, which needs e-mail')}
                        >
                          Talk to us
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="trust" className="l-trust">
          <div className="l-wrap">
            <div className="l-eyebrow" data-reveal>
              Trust and privacy
            </div>
            <h2 data-reveal style={sv({ '--d': '.05s' })}>
              Careful with what is yours.
            </h2>
            <ul className="l-rules6">
              {TRUST.map(([k, b, d], i) => (
                <li key={k} data-reveal style={sv({ '--d': `${i * 0.06}s` })}>
                  <span className="l-k">{k}</span>
                  <b>{b}</b>
                  <span className="l-d">{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" className="l-faq">
          <div className="l-wrap l-faq-grid">
            <div data-reveal>
              <div className="l-eyebrow">Questions</div>
              <h2>Plain answers.</h2>
            </div>
            <div data-reveal style={sv({ '--d': '.1s' })}>
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="l-final l-dark">
          <div className="l-wrap">
            <img className="l-sym" src="/brand/actigen-symbol-reversed.png" alt="" data-reveal />
            <h2 data-reveal style={sv({ '--d': '.05s' })}>
              Start with one box of papers.
            </h2>
            <p className="l-lead" style={{ margin: '18px auto 0' }} data-reveal>
              Add a few pages and see what ACTIGEN reads, repairs and connects. You decide what stays.
            </p>
            <div className="l-cta" data-reveal style={sv({ '--d': '.15s' })}>
              <Link className="l-btn l-blue" to="/signup">
                Start free <Arrow />
              </Link>
              <Link className="l-btn l-ghost" to="/signin">
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="l-wrap">
          <div className="l-fcols">
            <div>
              <img src="/brand/actigen-logo-reversed.png" alt="ACTIGEN" />
              <p>
                Read, restore and connect what you kept.
                <br />
                English interface.
              </p>
            </div>
            <div>
              <h3>Product</h3>
              <Jump id="what">What it does</Jump>
              <Jump id="how">How it works</Jump>
              <Link to="/signin">Sign in</Link>
            </div>
            <div>
              <h3>Who it is for</h3>
              <Jump id="who">Individuals</Jump>
              <Jump id="who">Enterprises</Jump>
              <Jump id="who">Archives</Jump>
            </div>
            <div>
              <h3>Help</h3>
              <button type="button" onClick={off('the guide')}>
                Guide
              </button>
              <button type="button" onClick={off('the privacy notice')}>
                Privacy
              </button>
              <button type="button" onClick={off('the terms')}>
                Terms
              </button>
              <button type="button" onClick={off('the contact form, which needs e-mail')}>
                Contact
              </button>
            </div>
          </div>
          <div className="l-fine">
            <span>&copy; ACTIGEN</span>
            <span>All pictures are public-domain samples. Names and figures on this page are samples.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
