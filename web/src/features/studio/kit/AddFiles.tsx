import { useState, type ReactNode } from 'react';
import type { FileOut } from '../../../../../shared/contract/library.ts';
import { UploadPanel } from '../../../pages/upload.tsx';
import { navigate } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { useToast } from '../../../ui/Toast.tsx';

/** The Add files button of a Studio page. It opens the uploader in a window; when files are kept it says how many and offers the next step. */
export function AddFiles({
  into = '',
  onAdded,
  variant = 'primary',
}: {
  /** The project or collection the files go to at first. */
  into?: string;
  onAdded?: (saved: FileOut[]) => void;
  variant?: 'primary' | 'ghost';
}): ReactNode {
  const me = useMe();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const archive = me.accountType === 'archives';
  const done = (saved: FileOut[], collection: string): void => {
    if (saved.length === 0) return;
    setOpen(false);
    onAdded?.(saved);
    const where = collection ? `/studio/${archive ? 'collections' : 'projects'}/${collection}` : '/studio/files';
    const here = window.location.pathname === where;
    const first = saved[0];
    toast(`${saved.length} ${saved.length === 1 ? 'file' : 'files'} added.`, {
      tone: 'ok',
      action:
        here && first
          ? { label: 'Open the first one', onAction: () => navigate(`/studio/files/${first.id}/read`) }
          : {
              label: collection ? `Open the ${archive ? 'collection' : 'project'}` : 'Open Files',
              onAction: () => navigate(where),
            },
    });
  };
  return (
    <>
      <Button icon="upload" iconMotion="nudge" variant={variant} onClick={() => setOpen(true)}>
        Add files
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Add files">
        {open ? <UploadPanel into={into} onDone={done} /> : null}
      </Dialog>
    </>
  );
}
