import type { ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { hasMenu } from '../../shell/access.ts';
import { Chip } from '../../ui/Chip.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { StatusWord, type Word } from '../studio/kit/StatusWord.tsx';
import styles from './Help.module.css';

const FAQ = (studio: boolean): readonly { q: string; a: string }[] => [
  {
    q: 'Who can see my files?',
    a: 'Only the people of your workspace, and each one sees what their role allows. A page that is not open to your role is not shown in your menu. People who might be alive are hidden from most roles, and an export leaves them out unless an Admin includes them.',
  },
  {
    q: 'What does a credit pay for?',
    a: 'Work that a reading engine does for you. Adding files, looking at them, typing words and checking them cost nothing. Credits and plan shows what is left and what each kind of work costs.',
  },
  ...(studio
    ? [
        {
          q: 'How do I give pages to a colleague to check?',
          a: 'Open the Review queue, tick the things that wait, choose Assign selected and pick a person. They get a notice and find the work under Mine.',
        },
        {
          q: 'How do I take a project out of ACTIGEN?',
          a: 'Open the project, choose Exports, then New export. You can take a zip of the files and typed pages, the tags as a spreadsheet, or a PDF of the typed pages.',
        },
        {
          q: 'Can I save the steps I use as a workflow?',
          a: "An Admin can build and save workflows on the Workflows page, or save the restoration tools of a page as one. Choose one in a project's settings and each file goes through its steps, by itself when it arrives or with Run this workflow now. A run waits for a person at a Review or Approval step.",
        },
      ]
    : [
        {
          q: 'How do I let a visitor in for a day?',
          a: 'Open Sharing and use Guest pass. The code is shown once. The visitor enters it on the guest page and gets a small space that stops working after a day.',
        },
      ]),
  {
    q: 'Something did not work. What now?',
    a: 'Try again once. If it still fails, tell the Owner or an Admin of your workspace what you pressed and what the screen said. A support chat is not connected yet.',
  },
];

/** Plain-words help for people who are new. It says what works today and what is not connected, using what this workspace really has switched on. */
export function HelpPage(): ReactNode {
  const me = useMe();
  const studio = me.accountType === 'enterprise';
  const engine = me.engine.connected;
  const state: readonly { name: string; word: Word; line: string }[] = [
    { name: 'Adding and organising files', word: 'Working', line: 'Files are kept as they came and are never changed.' },
    {
      name: 'Typing and checking the words of a page',
      word: 'Working',
      line: 'A person types or fixes the words, and a second person can confirm them.',
    },
    ...(studio
      ? [{ name: 'Exports', word: 'Working' as const, line: 'A zip, the tags as a spreadsheet, and a PDF of the typed pages.' }]
      : []),
    {
      name: 'Reading pages and restoring pictures',
      word: engine ? 'Working' : 'Not connected',
      line: engine
        ? 'The reading engine is switched on. What it reads is a draft until a person checks it.'
        : 'No reading engine is switched on for this workspace yet, so pages are kept as pictures and nothing is read for you.',
    },
    {
      name: 'Scanning from a scanner',
      word: me.scanner.available ? 'Working' : 'Not connected',
      line: me.scanner.available ? 'A scanner is connected.' : 'No scanner is connected to this workspace.',
    },
    { name: 'Buying credits and changing plan', word: 'Not connected', line: 'No payment service is switched on. Nothing is charged.' },
  ];
  const next = studio
    ? ([['/studio/projects', 'Projects']] as const)
    : (
        [
          ['/app/add', 'Add something'],
          ['/app/library', 'Documents'],
          ['/app/tree', 'Family tree'],
          ['/app/share', 'Sharing'],
          ['/app/credits', 'Credits and plan'],
        ] as const
      ).filter(([to]) => hasMenu(me, to));
  return (
    <div className={styles.page}>
      <PageHeader title="Help" sub="Plain answers about adding things, checking them and sharing them. Nothing here changes your files." />
      <section className={styles.card} aria-labelledby="help-first">
        <h2 id="help-first">First steps</h2>
        <ol className={styles.steps}>
          <li>
            <b>Add something.</b>{' '}
            {studio ? 'Open a project and add files to it.' : 'Choose Add and pick a document, photo, recording or film.'} Adding and
            looking cost nothing.
          </li>
          <li>
            <b>Let it be read.</b>{' '}
            {engine
              ? 'The reading engine turns the picture of a page into words.'
              : 'The reading engine is not switched on yet, so you can type the words of a page yourself.'}
          </li>
          <li>
            <b>Check what was read.</b> Words made by a computer are a draft. A person reads each page and fixes it.
          </li>
          <li>
            <b>Keep it or share it.</b>{' '}
            {studio
              ? 'Export a project to take it out of ACTIGEN. Every export is written in the history.'
              : 'Share a family link or a public page.'}
          </li>
        </ol>
      </section>
      <section className={styles.card} aria-labelledby="help-state">
        <h2 id="help-state">What works today in {me.spaceName}</h2>
        <dl className={styles.state}>
          {state.map((s) => (
            <div key={s.name}>
              <dt>
                {s.name} <StatusWord word={s.word} />
              </dt>
              <dd>{s.line}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className={styles.card} aria-labelledby="help-words">
        <h2 id="help-words">Words you will see</h2>
        <dl className={styles.words}>
          <div>
            <dt>
              <StatusWord word="Working" />
            </dt>
            <dd>Real. It does what it says with your own files.</dd>
          </div>
          <div>
            <dt>
              <StatusWord word="Preview" />
            </dt>
            <dd>A real screen with example content on it. The example is marked Sample.</dd>
          </div>
          <div>
            <dt>
              <StatusWord word="Not connected" />
            </dt>
            <dd>It needs something that is not switched on yet. The screen says what, and nothing is faked.</dd>
          </div>
          <div>
            <dt>
              <Chip tone="amber">AI draft</Chip>
            </dt>
            <dd>Made by a computer. You decide whether to keep it.</dd>
          </div>
        </dl>
      </section>
      <section className={styles.card} aria-labelledby="help-faq">
        <h2 id="help-faq">Common questions</h2>
        <div>
          {FAQ(studio).map((f) => (
            <details key={f.q} className={styles.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <section className={styles.card} aria-labelledby="help-keys">
        <h2 id="help-keys">Using the keyboard</h2>
        <p>
          Tab moves to the next button or link, and Shift with Tab goes back. Enter or Space presses the one you are on. Escape closes a
          window. Arrow keys move between tabs.
        </p>
      </section>
      {next.length > 0 ? (
        <section className={styles.card} aria-labelledby="help-next">
          <h2 id="help-next">Go to</h2>
          <ul className={styles.links}>
            {next.map(([to, label]) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** A small link in the corner of the first-steps page, so help is one press away from the start. */
export function HelpCorner(): ReactNode {
  return (
    <Link className={`btn g ${styles.corner}`} to="/app/help">
      Help
    </Link>
  );
}
