import { z } from 'zod';
import { ep } from '../api.ts';
import { Id, Iso, Ok, Text } from '../schema.ts';
import { ShareOut } from './people.ts';

// Ask about your family, as a chat: conversations kept per person and space, messages that branch when a question is edited or an answer
// is asked again, and every answer built only from the person's own files, each line citing where it came from.

/** The longest question, in characters. The composer shows how close you are. */
export const ASK_MAX = 4000;
/** A question may hold new lines and tabs, but no other control characters. */
export const AskText = z
  .string()
  .trim()
  .min(1)
  .max(ASK_MAX)
  .refine((s) => !/[\u0000-\u0008\u000b-\u001f\u007f‪-‮⁦-⁩]/.test(s), 'Contains characters that are not allowed');

export const ChatOut = z.object({ id: Id, title: z.string(), pinned: z.boolean(), created: Iso, updated: Iso });
export type ChatOut = z.infer<typeof ChatOut>;

/** One place an answer came from. `n` is the number the answer cites as [n]; `to` opens the exact file, page or person. */
export const SourceOut = z.object({
  n: z.number().int().min(1),
  kind: z.enum(['person', 'file', 'page', 'event']),
  title: z.string(),
  to: z.string(),
  snippet: z.string(),
});
export type SourceOut = z.infer<typeof SourceOut>;

export const MessageOut = z.object({
  id: Id,
  parentId: Id.nullable(),
  role: z.enum(['user', 'assistant']),
  text: z.string(),
  sources: z.array(SourceOut),
  /** Files the question was asked about (attached), by id and name. */
  files: z.array(z.object({ id: Id, name: z.string() })),
  /** done: complete. stopped: the person pressed Stop. failed: something broke part way. */
  status: z.enum(['done', 'stopped', 'failed']),
  /** Which engine wrote it; "none" means it is a list of what was found, written by no AI. */
  engine: z.string(),
  rating: z.number().int().min(-1).max(1),
  ratingNote: z.string(),
  created: Iso,
});
export type MessageOut = z.infer<typeof MessageOut>;

export const AskIn = z.object({
  /** The message the new one hangs under: the last answer for a follow-up, the edited question's parent for an edit, the question itself to ask again. */
  parentId: Id.nullable(),
  /** The question. Left out to ask the same question again (regenerate): then parentId must be a question. */
  text: AskText.optional(),
  files: z.array(Id).max(5).default([]),
});

/** What the ask call streams, one JSON object per line. */
export const AskEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('start'), question: MessageOut.nullable(), answer: MessageOut, chat: ChatOut }),
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('done'), answer: MessageOut }),
]);
export type AskEvent = z.infer<typeof AskEvent>;

export const chat = {
  list: ep('GET', '/api/chats', z.object({ q: Text(100).optional() }), z.object({ chats: z.array(ChatOut) })),
  create: ep('POST', '/api/chats', z.object({}), ChatOut),
  get: ep('GET', '/api/chats/:id', z.object({}), z.object({ chat: ChatOut, messages: z.array(MessageOut) })),
  update: ep('PATCH', '/api/chats/:id', z.object({ title: Text(120).min(1).optional(), pinned: z.boolean().optional() }), ChatOut),
  remove: ep('DELETE', '/api/chats/:id', z.object({}), Ok),
  /** Streams the answer as lines of AskEvent (application/x-ndjson). The body is AskIn, read by the handler itself because it streams. */
  ask: ep('POST', '/api/chats/:id/ask', z.object({}), z.void()),
  rate: ep(
    'POST',
    '/api/chats/:id/messages/:mid/rating',
    z.object({ rating: z.number().int().min(-1).max(1), note: Text(500).default('') }),
    MessageOut,
  ),
  /** The conversation (the branch ending at `leaf`) as a Markdown, PDF or Word file. */
  export: ep('GET', '/api/chats/:id/export', z.object({ format: z.enum(['md', 'pdf', 'docx']), leaf: Id.optional() }), z.void()),
  /** A read-only link to one answer and its question (the sharing rules of feature 142). It ends, and can be stopped in Sharing. */
  share: ep(
    'POST',
    '/api/chats/:id/messages/:mid/share',
    z.object({ kind: z.enum(['family_link', 'public_page']).default('family_link'), days: z.number().int().min(1).max(90).default(14) }),
    z.object({ share: ShareOut, link: z.string() }),
  ),
  /** Questions to start with, made from the names and years really in this space. */
  suggestions: ep('GET', '/api/chat-suggestions', z.object({}), z.object({ suggestions: z.array(z.string()) })),
};
