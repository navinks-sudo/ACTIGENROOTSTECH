import type { z } from 'zod';
import type { Notice } from '../../shared/contract/home.ts';
import type { App } from './context.ts';
import { newId, now } from './db.ts';

/** Writes one short notice for one person. The bell and the Notifications page read these. */
export function notify(
  app: App,
  o: {
    space: string;
    user: string;
    kind: z.infer<typeof Notice>['kind'];
    title: string;
    body?: string;
    to?: string;
    action?: string;
    at?: string;
  },
): void {
  app.db.run(
    'INSERT INTO notices(id,space_id,user_id,kind,title,body,to_path,action,created) VALUES(?,?,?,?,?,?,?,?,?)',
    newId(),
    o.space,
    o.user,
    o.kind,
    o.title,
    o.body ?? '',
    o.to ?? '',
    o.action ?? '',
    o.at ?? now(),
  );
}
