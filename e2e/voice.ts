// Voice chat on Ask, as Maeve Walsh: "Talk with voice" opens the call screen, a spoken question is asked, the answer is read out loud and
// lands in the chat with its sources, then it listens again. The browser's microphone and voice are stood in for, so no sound is needed.
// Run:  node --env-file=.local/env e2e/voice.ts        (the app must be built first: npm run build)
import { join } from 'node:path';
import { root, scenario } from './harness.ts';

process.env.ACTIGEN_SHOTS ??= join(root, 'evidence', 'screens', 'ask-voice');

// a stand-in microphone that "hears" window.__say once, and a stand-in voice that records what it read
const FAKE = `(() => {
  window.__spoken = []; window.__starts = 0;
  class Rec { start() { window.__starts++; setTimeout(() => {
      const t = window.__say; window.__say = null;
      if (t && this.onresult) this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] });
      if (this.onend) this.onend();
    }, 250); }
    stop() {} }
  window.SpeechRecognition = Rec;
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 400); }, cancel() {},
    getVoices() { return []; }, addEventListener() {}, removeEventListener() {} } });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
})()`;

await scenario({ name: 'voice', port: 8172, email: 'maeve.walsh@walsh.example.test' }, async (t) => {
  const { page, check } = t;
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE });
  await t.open('/app/ask', 1440, 900, "document.querySelector('#ask-input')");
  const btn = "[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Talk with voice')";
  check('an empty box offers voice chat', await page.eval<boolean>(`!!${btn}`));
  await page.eval(`${btn}.click()`);
  await page.until('document.querySelector(\'[role=dialog][aria-label="Voice chat"]\')', 'the voice screen', 5000);
  check('it says it is listening', /Listening/.test(await page.text()));
  await t.shot('voice-listening-1440.png');
  await page.eval("window.__say = 'When did Thomas Walsh sail to Boston?'");
  await page.until('window.__spoken.length > 0', 'the answer read out', 20000);
  check('the answer is read sentence by sentence', (await page.eval<number>('window.__spoken.length')) > 1);
  const said = await page.eval<string>("window.__spoken.join(' ')");
  check('the answer is read out without source numbers', /Boston/.test(said) && !/\(\d+\)/.test(said), said.slice(0, 160));
  const inChat = await page.eval<string>("[...document.querySelectorAll('article[aria-label=Answer]')].at(-1)?.innerText ?? ''");
  check('the answer is also written in the chat', /1921: Sailed to Boston/.test(inChat));
  await t.shot('voice-answering-1440.png');
  const before = await page.eval<number>('window.__starts');
  await page.until(`window.__starts > ${before}`, 'listening again', 5000);
  check('after the answer it listens again', true);
  await page.eval("[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='End voice chat').click()");
  await page.until('!document.querySelector(\'[role=dialog][aria-label="Voice chat"]\')', 'the voice screen closed', 3000);
  check('End closes the voice screen', true);
  await t.open('/app/ask', 390, 844, "document.querySelector('#ask-input')");
  await page.eval(`${btn}.click()`);
  await page.until('document.querySelector(\'[role=dialog][aria-label="Voice chat"]\')', 'the voice screen on a phone', 5000);
  check('the voice screen fits a phone', await t.fits());
  await t.shot('voice-phone-390.png');
});
