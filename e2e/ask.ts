// The Ask chat in a real browser, as Maeve Walsh (sample family): a new chat, a question answered in pieces with citation chips, asking again
// and editing (versions < 1/2 >), Stop, copy, rename, delete with Undo, and the phone drawer. Pictures go to evidence/screens/ask-chat.
// Run:  node --env-file=.local/env e2e/ask.ts        (the app must be built first: npm run build)
import { join } from 'node:path';
import { root, scenario, wait } from './harness.ts';

process.env.ACTIGEN_SHOTS ??= join(root, 'evidence', 'screens', 'ask-chat');

await scenario({ name: 'ask', port: 8171, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.send('Browser.grantPermissions', { origin: t.base, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }, false);
  const ready = "document.querySelector('#page-title') && document.querySelector('#ask-input')";
  const count = (sel: string): Promise<number> => page.eval<number>(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  const press = (label: string, nth = -1): Promise<boolean> =>
    page.eval<boolean>(
      `(() => { const all=[...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&(b.getAttribute('aria-label')===${JSON.stringify(label)}||b.textContent.trim()===${JSON.stringify(label)})); const b=all.at(${nth}); if(!b) return false; b.click(); return true; })()`,
    );
  const lastAnswer = (): Promise<string> =>
    page.eval<string>("[...document.querySelectorAll('article[aria-label=Answer]')].at(-1)?.innerText ?? ''");
  const answered =
    "(() => { const a=[...document.querySelectorAll('article[aria-label=Answer]')].at(-1); return a && !a.hasAttribute('aria-busy') && /Not connected/.test(a.innerText); })()";
  const askQ = async (q: string): Promise<void> => {
    await page.fill('Your question', q);
    await wait(150);
    check(`Send is ready for “${q}”`, await press('Send'));
  };

  // ---- the empty chat ----
  await t.open('/app/ask', 1440, 900, ready);
  check('one main heading', (await count('h1')) === 1);
  const chips = await page.eval<string[]>(
    '[...document.querySelectorAll(\'ul[aria-label="Questions to start with"] button\')].map(b=>b.innerText)',
  );
  check(
    'suggestions come from the real tree',
    chips.length >= 2 && chips.some((c) => /Walsh|Doherty|Hughes|Keane/.test(c)),
    chips.join(' | '),
  );
  check('the engine is said to be not connected', (await page.text()).includes('Written answers: Not connected'));
  check('the empty chat fits the window', await t.fits());
  await t.shot('ask-empty-1440.png');

  // ---- a question, answered in pieces, with citations ----
  await page.eval(
    `window.__seen = new Set(); window.__poll = setInterval(() => { const a=[...document.querySelectorAll('article[aria-label=Answer]')].at(-1); if (a) window.__seen.add(a.innerText.length); }, 15)`,
  );
  await askQ('When did Thomas Walsh sail to Boston?');
  await page.until(answered, 'the answer', 15000);
  const lengths = await page.eval<number>('(clearInterval(window.__poll), window.__seen.size)');
  check('the answer arrived in pieces (streamed)', lengths > 4, `${lengths} sizes seen`);
  const text = await lastAnswer();
  check('the answer says it is from the files', text.includes('Here is what I found in your files'), text.slice(0, 200));
  check('the answer names the sailing date', /1921: Sailed to Boston/.test(text), text.slice(0, 400));
  check('the answer is labelled as not written by AI and to be checked', text.includes('check before you rely on it'));
  const cites = await page.eval<string[]>(
    "[...document.querySelectorAll('article[aria-label=Answer] a[aria-label^=\"Source\"]')].map(a=>a.getAttribute('href'))",
  );
  check(
    'every citation links to a person or a file',
    cites.length >= 2 && cites.every((h) => /^\/app\/(people|files)\//.test(h)),
    cites.join(' '),
  );
  check('the URL holds the chat', await page.eval<boolean>("new URLSearchParams(location.search).has('c')"));
  check('the chat is listed under Today', /Today[\s\S]*When did Thomas Walsh/.test(await t.text('#ask-chats')));
  await t.shot('ask-chat-1440.png');

  // ---- copy ----
  check('Copy is there', await press('Copy'));
  await page.until("document.body.innerText.includes('Answer copied.')", 'the copied note', 4000).then(
    () => check('the answer was copied', true),
    () => check('the answer was copied', false),
  );

  // ---- ask again: a second version of the answer ----
  check('Ask again is there', await press('Ask again'));
  await page.until('document.querySelector(\'article[aria-label=Answer] [aria-label="Version 2 of 2"]\')', 'answer version 2/2', 15000);
  await page.until(answered, 'the new answer', 15000);
  check('asking again made version 2 of 2', true);
  await press('Previous version');
  await page.until('document.querySelector(\'article[aria-label=Answer] [aria-label="Version 1 of 2"]\')', 'answer version 1/2', 4000);
  check('the switch goes back to version 1', true);

  // ---- edit the question: a branch ----
  check('Edit is there', await press('Edit and ask again'));
  await wait(150);
  await page.eval(
    "(() => { const el=document.querySelector('textarea[aria-label=\"Edit your question\"]'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Where was Thomas Walsh born?'); el.dispatchEvent(new Event('input',{bubbles:true})); setTimeout(() => el.form.requestSubmit(), 50); })()",
  );
  await page.until(
    'document.querySelector(\'article[aria-label="Your question"] [aria-label="Version 2 of 2"]\')',
    'question version 2/2',
    15000,
  );
  await page.until(answered, 'the answer to the edit', 15000);
  check('the edited question shows', (await page.text()).includes('Where was Thomas Walsh born?'));
  check('the edit answer names the birth', /1898: Born, County Donegal/.test(await lastAnswer()));
  await t.shot('ask-branch-1440.png');
  await press('Previous version', 0);
  await page.until("document.body.innerText.includes('When did Thomas Walsh sail to Boston?')", 'the first question again', 4000);
  check('the first branch is still there', !(await page.text()).includes('Where was Thomas Walsh born?'));

  // ---- Stop ----
  await askQ('Which papers mention the Walsh family?');
  await wait(60);
  check('Stop shows while answering', await press('Stop answering'));
  await page.until("document.body.innerText.includes('Stopped.')", 'the stopped note', 6000).then(
    () => check('Stop cuts the answer short', true),
    () => check('Stop cuts the answer short', false),
  );

  // ---- rename ----
  const id = await page.eval<string>("new URLSearchParams(location.search).get('c')");
  await page.eval("document.querySelector('#ask-chats li[class*=chatOn] button[aria-haspopup=menu]').click()");
  await wait(150);
  check('Rename is in the menu', await press('Rename'));
  await wait(150);
  await page.eval(
    "(() => { const i=document.querySelector('input[aria-label=\"New name for this chat\"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Thomas and Boston'); i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); })()",
  );
  await page.until("document.querySelector('#ask-chats').innerText.includes('Thomas and Boston')", 'the new name', 4000);
  const saved = await page.eval<{ chats: { id: string; title: string }[] }>("fetch('/api/chats').then(r=>r.json())");
  check(
    'the new name is saved',
    saved.chats.some((c) => c.id === id && c.title === 'Thomas and Boston'),
  );

  // ---- delete, then Undo ----
  await page.eval("document.querySelector('#ask-chats li[class*=chatOn] button[aria-haspopup=menu]').click()");
  await wait(150);
  check('Delete is in the menu', await press('Delete'));
  await page.until("!document.querySelector('#ask-chats').innerText.includes('Thomas and Boston')", 'the chat leaving the list', 4000);
  check('Undo is offered', await press('Undo'));
  await page.until("document.querySelector('#ask-chats').innerText.includes('Thomas and Boston')", 'the chat coming back', 4000);
  await wait(7000);
  const after = await page.eval<{ chats: { id: string }[] }>("fetch('/api/chats').then(r=>r.json())");
  check(
    'after Undo the chat is still kept',
    after.chats.some((c) => c.id === id),
  );

  // ---- keys ----
  await page.eval("document.activeElement?.blur(); document.dispatchEvent(new Event('x'))");
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '/', text: '/' });
  await wait(100);
  check('/ goes to the question box', (await page.eval<string>('document.activeElement?.id ?? ""')) === 'ask-input');
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'k', modifiers: 2, windowsVirtualKeyCode: 75 });
  await page.until(
    "!new URLSearchParams(location.search).has('c') && document.querySelector('ul[aria-label=\"Questions to start with\"]')",
    'a new chat',
    4000,
  );
  check('Ctrl K starts a new chat', true);

  const unnamed = await t.a11y();
  check('every control has a name, no duplicate ids', unnamed.length === 0, unnamed.join('; '));

  // ---- phone ----
  await t.open(`/app/ask?c=${id}`, 375, 812, ready);
  await page.until("document.querySelector('article[aria-label=Answer]')", 'the chat on a phone', 8000);
  check(
    'on a phone the list of chats is a closed drawer',
    await page.eval<boolean>("getComputedStyle(document.querySelector('#ask-chats')).visibility === 'hidden'"),
  );
  check('the phone page fits', await t.fits());
  await t.shot('ask-chat-375.png');
  check('the drawer button is there', await press('Show the list of chats'));
  await wait(600);
  check('the drawer opens', await page.eval<boolean>("getComputedStyle(document.querySelector('#ask-chats')).visibility === 'visible'"));
  await t.shot('ask-drawer-375.png');
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await wait(500);
  check('the drawer closes', await page.eval<boolean>("getComputedStyle(document.querySelector('#ask-chats')).visibility === 'hidden'"));
  await t.open('/app/ask', 375, 812, ready);
  await t.shot('ask-empty-375.png');

  const noise = t.noise();
  check('no console errors or refused calls', noise.length === 0, noise.join(' | ').slice(0, 400));
});
