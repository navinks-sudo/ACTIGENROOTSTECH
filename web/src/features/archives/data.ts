// The only place this feature reaches into the older shared pieces (loading state, toasts, the ask-for-access card).
// When those move into ui/, change the three lines below and nothing else.
export { useData, msg, useToast, when, type Data } from '../../ui.tsx';
export { ApprovalPending, RequestAccessCard } from '../../access.tsx';
export { call, contentUrl, ApiError } from '../../api.ts';
export { useLevel, useMe, useSession } from '../../session.tsx';

/** The shared table clips what does not fit instead of scrolling, so on a phone a list opens as cards. The person can still pick Table. */
export const tableView = (): 'table' | 'grid' => (window.matchMedia('(max-width: 600px)').matches ? 'grid' : 'table');
