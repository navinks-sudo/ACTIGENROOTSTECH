import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Button } from '../../ui/Button.tsx';
import { Icon } from '../../ui/Icon.tsx';
import styles from './Add.module.css';

/** Where files are dropped or chosen. While a file is dragged over it a solid line draws round the dashed edge and the icon lifts. Choose files and the phone camera are real buttons, so the keyboard works. */
export function DropArea({ onFiles }: { onFiles: (files: File[]) => void }): ReactNode {
  const chooser = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent): void => {
    e.preventDefault();
    setOver(false);
    onFiles([...e.dataTransfer.files]);
  };
  const picked = (e: { currentTarget: HTMLInputElement }): void => {
    const files = [...(e.currentTarget.files ?? [])];
    e.currentTarget.value = '';
    onFiles(files);
  };
  return (
    <section
      className={styles.drop}
      data-over={over}
      aria-label="Add files"
      onDragEnter={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <svg className={styles.rim} aria-hidden="true">
        <rect rx="18" ry="18" pathLength={1} />
      </svg>
      <span className={styles.up} aria-hidden="true">
        <Icon name="upload" size={30} strokeWidth={1.5} />
      </span>
      <b className={styles.dropTitle}>Drop files here</b>
      <span className={styles.or}>or</span>
      <div className={styles.buttons}>
        <Button onClick={() => chooser.current?.click()}>Choose files</Button>
        <Button variant="ghost" icon="qr" onClick={() => camera.current?.click()}>
          Use my phone camera
        </Button>
      </div>
      <input ref={chooser} type="file" multiple hidden aria-label="Choose files" onChange={picked} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Use my phone camera" onChange={picked} />
    </section>
  );
}
