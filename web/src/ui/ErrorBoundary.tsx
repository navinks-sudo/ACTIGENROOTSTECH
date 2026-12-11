import { Component, type ReactNode } from 'react';
import { Button } from './Button.tsx';
import styles from './ErrorBoundary.module.css';
import { isStaleBuild, reloadForUpdate } from '../staleBuild.ts';

interface Props {
  /** Names the part of the app, in plain words, for the message ("the library"). */
  name: string;
  /** When this changes (the address, say) the boundary clears itself, so moving to another page is never stuck on an error. */
  resetKey?: string;
  children: ReactNode;
}
interface State {
  failed: boolean;
}

/** Catches a crash in one part of the app so the rest keeps working. React has no hook for this, so this is the one class in the code base. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };
  static getDerivedStateFromError(): State {
    return { failed: true };
  }
  override componentDidCatch(error: unknown): void {
    if (isStaleBuild(error)) reloadForUpdate();
  }
  override componentDidUpdate(prev: Props): void {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={styles.box} role="alert">
        <h2 className={styles.title}>Something went wrong in {this.props.name}</h2>
        <p className={styles.text}>Nothing you saved was lost. Try again; if it keeps happening, tell your administrator.</p>
        <Button variant="ghost" icon="refresh" iconMotion="spin" onClick={() => this.setState({ failed: false })}>
          Try again
        </Button>
      </div>
    );
  }
}
