import { sql } from "./db";

/** Shared across server processes. A failed check refuses the call. */
export async function takeSlot(bucket: string, limit: number): Promise<boolean> {
  try {
    const rows = await sql<{ hits: number }>(
      `insert into rate_limits (bucket, hits, window_start) values ($1, 1, now())
       on conflict (bucket) do update set
         hits = case when rate_limits.window_start < now() - interval '1 minute' then 1 else rate_limits.hits + 1 end,
         window_start = case when rate_limits.window_start < now() - interval '1 minute' then now() else rate_limits.window_start end
       returning hits`,
      [bucket],
    );
    return (rows[0]?.hits ?? limit + 1) <= limit;
  } catch {
    return false;
  }
}
