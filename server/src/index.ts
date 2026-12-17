// The Worker's entry (R46). Cloudflare treats every export of this file as an entry point, so it
// exports only the fetch handler and the Durable Object class; the logic is in app.ts.
import { handle, ReminderObject, type Env } from './app';

export { ReminderObject };

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
};
