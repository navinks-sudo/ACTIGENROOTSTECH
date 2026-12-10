import type { Me } from '../../../shared/contract/auth.ts';

/** The Roots shell parts (plan meter, workspace switcher, New menu, palette) belong to a person with an Individual account: nobody else's screen changes. */
export const inRootsShell = (me: Me): boolean => me.accountType === 'individual' && me.roleKind === 'customer';
/** True if the server put this page in the person's own menu: the one place that says whether they may open it. */
export const hasMenu = (me: Me, to: string): boolean => me.nav.some((n) => n.to === to);
