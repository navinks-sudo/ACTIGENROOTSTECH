import type { IncomingMessage, ServerResponse } from 'node:http';
import type { z } from 'zod';
import { fill, type Endpoint, type In, type Method, type Out } from '../../shared/api.ts';
import type { App } from './context.ts';
import type { Actor, Guard, Verdict } from './authz.ts';
import { HttpError, parseWith, readJson } from './http.ts';
import type { SessionRow, UserRow } from './session.ts';

export interface PubCtx {
  app: App;
  req: IncomingMessage;
  res: ServerResponse;
  params: Record<string, string>;
  query: URLSearchParams;
  ip: string;
  rid: string;
  /** Set by a handler that wants a cookie sent with the JSON answer. */
  headers: Record<string, string | string[]>;
}
export interface Ctx extends PubCtx {
  user: UserRow;
  session: SessionRow;
  token: string;
  actor: Actor;
  /** The space this request works in. Empty only on self/stage routes, which must not use it. */
  spaceId: string;
  verdict: Verdict | null;
  /** Filled when the level is "Limited": the plain words that say which part is allowed. */
  limited: string | null;
}
export interface RouteDef {
  name: string;
  method: Method;
  path: string;
  regex: RegExp;
  keys: string[];
  guard: Guard;
  passive: boolean;
  raw: boolean;
  /** Another site may post to it (Apple's form post). Everything else refuses cross-site posts. */
  crossSite: boolean;
  /** Runs the handler. Throws HttpError for refusals. The return value is already checked against the answer schema. */
  exec(c: PubCtx | Ctx): Promise<unknown>;
}
interface Options {
  guard: Guard;
  /** A request a page makes on its own (checking for news). It does not keep the person signed in. */
  passive?: boolean;
  /** The handler reads the request body or writes the response itself (upload, download). */
  raw?: boolean;
}
const compile = (path: string): { regex: RegExp; keys: string[] } => {
  const keys: string[] = [];
  const src = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:([a-z]+)/g, (_m, k: string) => {
    keys.push(k);
    return '([^/]+)';
  });
  return { regex: new RegExp(`^${src}$`), keys };
};

export class Routes {
  readonly list: RouteDef[] = [];
  private nameOf(e: Endpoint): string {
    return `${e.method} ${e.path}`;
  }
  private input<S extends z.ZodType>(method: Method, schema: S, c: PubCtx, raw: boolean): Promise<z.infer<S>> {
    if (raw || method === 'GET' || method === 'DELETE') return Promise.resolve(parseWith(schema, Object.fromEntries(c.query)));
    return readJson(c.req, schema);
  }
  /** A call that needs no sign-in. Use sparingly: sign-in, sign-up, the public pages. */
  pub<E extends Endpoint>(
    e: E,
    run: (c: PubCtx, input: In<E>) => Promise<Out<E>>,
    opts: { raw?: boolean; crossSite?: boolean } = {},
  ): void {
    const { regex, keys } = compile(e.path);
    this.list.push({
      name: this.nameOf(e),
      method: e.method,
      path: e.path,
      regex,
      keys,
      guard: { public: true },
      passive: false,
      raw: opts.raw ?? false,
      crossSite: opts.crossSite ?? false,
      exec: async (c) => e.out.parse(await run(c, await this.input<E['in']>(e.method, e.in, c, opts.raw ?? false))),
    });
  }
  add<E extends Endpoint>(e: E, opts: Options, run: (c: Ctx, input: In<E>) => Promise<Out<E>>): void {
    const { regex, keys } = compile(e.path);
    this.list.push({
      name: this.nameOf(e),
      method: e.method,
      path: e.path,
      regex,
      keys,
      guard: opts.guard,
      passive: opts.passive ?? false,
      raw: opts.raw ?? false,
      crossSite: false,
      exec: async (c) => {
        if (!('user' in c)) throw new HttpError(500, 'Something went wrong on our side.', 'server');
        return e.out.parse(await run(c, await this.input<E['in']>(e.method, e.in, c, opts.raw ?? false)));
      },
    });
  }
  match(method: string, pathname: string): { route: RouteDef; params: Record<string, string> } | 'method' | null {
    let pathHit = false;
    for (const r of this.list) {
      const m = r.regex.exec(pathname);
      if (!m) continue;
      pathHit = true;
      if (r.method !== method) continue;
      const params: Record<string, string> = {};
      r.keys.forEach((k, i) => {
        try {
          params[k] = decodeURIComponent(m[i + 1] ?? '');
        } catch {
          throw new HttpError(400, 'Bad address.', 'bad_address');
        }
      });
      return { route: r, params };
    }
    return pathHit ? 'method' : null;
  }
}
export type Infer<S extends z.ZodType> = z.infer<S>;
export { fill };
