/** Wrap a route handler: converts thrown Responses (401/403) and errors into JSON. */
export function route<A extends unknown[]>(fn: (...a: A) => Promise<Response>) {
  return async (...a: A): Promise<Response> => {
    try { return await fn(...a); }
    catch (e) {
      if (e instanceof Response) return new Response(await e.text(), { status: e.status, headers: { 'content-type': 'application/json' } });
      console.error(e);
      return Response.json({ error: 'Server error' }, { status: 500 });
    }
  };
}
