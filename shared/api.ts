import { z } from 'zod';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export interface Endpoint<I extends z.ZodType = z.ZodType, O extends z.ZodType = z.ZodType> {
  readonly method: Method;
  readonly path: string;
  readonly in: I;
  readonly out: O;
}
/** Describes one call. The server binds a handler to it and the browser calls it; neither side repeats the shape. */
export const ep = <I extends z.ZodType, O extends z.ZodType>(method: Method, path: string, i: I, o: O): Endpoint<I, O> => ({
  method,
  path,
  in: i,
  out: o,
});
export type In<E extends Endpoint> = z.infer<E['in']>;
export type Out<E extends Endpoint> = z.infer<E['out']>;
/** Puts values into :names in a path. A name with no value is a mistake in the code, so it fails loudly instead of asking for the wrong address. */
export const fill = (path: string, params: Record<string, string | number> = {}): string =>
  path.replace(/:([a-z]+)/g, (_m, k: string) => {
    const v = params[k];
    if (v === undefined || v === '') throw new Error(`No value for :${k} in ${path}`);
    return encodeURIComponent(String(v));
  });
