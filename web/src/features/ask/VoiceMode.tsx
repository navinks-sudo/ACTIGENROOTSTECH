import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconButton } from '../../ui/Button.tsx';
import { maker, type Recognizer } from '../spacetools/voice.ts';
import { spoken } from './logic.ts';
import { say, useVoices } from './speech.ts';
import styles from './Ask.module.css';

export type VoiceStep = 'listening' | 'thinking' | 'speaking' | 'paused' | 'blocked';

const LINE: Readonly<Record<VoiceStep, string>> = {
  listening: 'Listening',
  thinking: 'Looking through your files',
  speaking: 'Answering',
  paused: 'Microphone off',
  blocked: 'The browser did not allow the microphone',
};

/** Talking with Ask, hands free, like a phone call: it listens, asks, reads the answer out, then listens again.
 * It uses only the browser's own speech recognition and voice. Answers still land in the chat with their sources. */
export function VoiceMode(p: { ask: (text: string) => Promise<string | null>; onClose: () => void }): ReactNode {
  const [step, setStep] = useState<VoiceStep>('listening');
  const [heard, setHeard] = useState('');
  const [answer, setAnswer] = useState('');
  const rec = useRef<Recognizer | null>(null);
  const open = useRef(true);
  const box = useRef<HTMLDivElement>(null);
  const stepNow = useRef<VoiceStep>('listening');
  const again = useRef<() => void>(() => undefined);
  useEffect(() => {
    stepNow.current = step;
  }, [step]);
  const { onClose } = p;
  // the newest ask, without restarting the call when the chat it belongs to changes
  const askRef = useRef(p.ask);
  useEffect(() => {
    askRef.current = p.ask;
  }, [p.ask]);
  const canSpeak = 'speechSynthesis' in window;
  const tones = useVoices();

  const stopAll = useCallback((): void => {
    rec.current?.stop();
    rec.current = null;
    window.speechSynthesis?.cancel();
  }, []);

  const listen = useCallback((): void => {
    const M = maker();
    if (!M || !open.current) return;
    window.speechSynthesis?.cancel();
    rec.current?.stop();
    const r = new M();
    r.continuous = false;
    r.interimResults = true;
    r.lang = document.documentElement.lang || 'en-GB';
    let final = '';
    r.onresult = (ev): void => {
      let live = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const t = res?.[0]?.transcript ?? '';
        if (res?.isFinal) final += t;
        else live += t;
      }
      setHeard((final + live).trim());
    };
    r.onerror = (ev): void => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') setStep('blocked');
    };
    r.onend = (): void => {
      if (rec.current !== r) return; // replaced or stopped on purpose
      rec.current = null;
      const q = final.trim();
      if (!open.current) return;
      if (!q) {
        // a silence: keep listening, unless the microphone was refused
        if (stepNow.current === 'listening') again.current();
        return;
      }
      setStep('thinking');
      setAnswer('');
      void askRef.current(q).then((a) => {
        if (!open.current) return;
        if (!a) return setStep('paused'); // stopped or failed: the chat shows why
        setAnswer(a);
        if (!canSpeak) return again.current();
        setStep('speaking');
        say(spoken(a), () => {
          if (open.current) again.current();
        });
      });
    };
    rec.current = r;
    setHeard('');
    setStep('listening');
    r.start();
  }, [canSpeak]);
  useEffect(() => {
    again.current = listen;
  }, [listen]);

  useEffect(() => {
    open.current = true;
    box.current?.querySelector<HTMLButtonElement>('[data-end]')?.focus();
    listen();
    return () => {
      open.current = false;
      stopAll();
    };
  }, [listen, stopAll]);

  const close = (): void => {
    open.current = false;
    stopAll();
    onClose();
  };
  const mute = (): void => {
    if (step === 'listening') {
      const r = rec.current;
      rec.current = null;
      r?.stop();
      setStep('paused');
    } else listen();
  };

  return (
    <div
      ref={box}
      className={styles.voice}
      role="dialog"
      aria-modal="true"
      aria-label="Voice chat"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <button
        type="button"
        className={styles.orb}
        data-step={step}
        aria-label={step === 'speaking' ? 'Interrupt and speak' : step === 'listening' ? 'Listening' : 'Start listening'}
        onClick={() => (step === 'listening' || step === 'thinking' ? undefined : listen())}
      >
        <span className={styles.bars} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      </button>
      <p className={styles.voiceStep} role="status" aria-live="polite">
        {LINE[step]}
      </p>
      <p className={styles.voiceText}>
        {step === 'speaking' || (step === 'paused' && answer)
          ? spoken(answer)
          : heard || (step === 'listening' ? 'Ask about a person, a place or a year' : '')}
      </p>
      <div className={styles.voiceBar}>
        <IconButton
          icon={step === 'listening' ? 'mic' : 'stop'}
          variant="ghost"
          label={step === 'listening' ? 'Turn the microphone off' : 'Turn the microphone on'}
          aria-pressed={step !== 'listening'}
          disabled={step === 'thinking'}
          onClick={mute}
        />
        <IconButton data-end="" icon="x" variant="danger" label="End voice chat" onClick={close} />
      </div>
      {tones.voices.length > 1 ? (
        <label className={styles.voicePick}>
          <span>Voice</span>
          <select
            value={tones.chosen}
            onChange={(e) => {
              tones.choose(e.target.value);
              say('This is how I will sound.');
            }}
          >
            {tones.voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*-\s*English.*$/, '')}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <p className={styles.voiceHint}>Answers are also written in the chat, with their sources. Esc ends.</p>
    </div>
  );
}
