import "server-only";
import { createClient } from "@supabase/supabase-js";

let client: ReturnType<typeof createClient> | undefined;

/** Service-role client. Server only: the key must never reach the browser. */
export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  client ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  // Rows are typed at the call sites (see lib/types.ts).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return client as any;
}

/**
 * Supabase returns at most 1,000 rows per request. This reads rows for many ids
 * in small groups so a long history is never silently cut off.
 */
export async function selectIn<T>(table: string, columns: string, field: string, ids: string[], size = 20): Promise<T[]> {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += size) {
    rows.push(...unwrap<T[]>(await db().from(table).select(columns).in(field, ids.slice(i, i + size))));
  }
  return rows;
}

export function unwrap<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(`Database error: ${result.error.message}`);
  return result.data as T;
}
