import { newId } from "../lib/crypto";

export async function insertActivity(
  db: D1Database,
  entry: {
    deviceId?: string;
    actorType: string;
    actorId?: string;
    action: string;
    payload?: unknown;
  },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO activity_logs (id, device_id, actor_type, actor_id, action, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      newId(),
      entry.deviceId ?? null,
      entry.actorType,
      entry.actorId ?? null,
      entry.action,
      entry.payload ? JSON.stringify(entry.payload) : null,
      Date.now(),
    )
    .run();
}

export async function listActivities(
  db: D1Database,
  deviceId: string,
  before: number | null,
  limit: number,
) {
  const take = Math.min(50, Math.max(1, limit));
  const rows = before
    ? await db
        .prepare(
          `SELECT id, action, payload, created_at FROM activity_logs
           WHERE device_id = ? AND created_at < ?
           ORDER BY created_at DESC LIMIT ?`,
        )
        .bind(deviceId, before, take + 1)
        .all()
    : await db
        .prepare(
          `SELECT id, action, payload, created_at FROM activity_logs
           WHERE device_id = ? ORDER BY created_at DESC LIMIT ?`,
        )
        .bind(deviceId, take + 1)
        .all();
  const list = (rows.results ?? []) as { id: string; action: string; payload: string | null; created_at: number }[];
  const hasMore = list.length > take;
  return { items: list.slice(0, take), hasMore };
}

export interface UsageRow {
  id: string;
  device_id: string;
  started_at: number;
  ended_at: number;
  duration_ms: number;
  max_a: number;
  max_b: number;
  stops: number;
  waves: string;
  note: string;
  tag: string;
  created_at: number;
}

function toUsage(r: UsageRow) {
  let waves: string[] = [];
  try {
    const parsed = JSON.parse(r.waves);
    if (Array.isArray(parsed)) waves = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    waves = [];
  }
  return {
    id: r.id,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    durationMs: r.duration_ms,
    maxA: r.max_a,
    maxB: r.max_b,
    stops: r.stops,
    waves,
    note: r.note,
    tag: r.tag === "practice" || r.tag === "official" ? r.tag : "",
  };
}

/** Cursor-paginated by `started_at`; `before=0` means newest page. */
export async function listUsagePage(
  db: D1Database,
  deviceId: string,
  before = 0,
  limit = 20,
): Promise<{ items: ReturnType<typeof toUsage>[]; hasMore: boolean }> {
  const take = Math.min(50, Math.max(1, limit));
  const rows = await db
    .prepare(
      `SELECT * FROM usage_records
       WHERE device_id = ? ${before > 0 ? "AND started_at < ?" : ""}
       ORDER BY started_at DESC LIMIT ?`,
    )
    .bind(...(before > 0 ? [deviceId, before, take + 1] : [deviceId, take + 1]))
    .all<UsageRow>();
  const list = rows.results ?? [];
  return { items: list.slice(0, take).map(toUsage), hasMore: list.length > take };
}

/** @deprecated use listUsagePage */
export async function listUsageByDevice(db: D1Database, deviceId: string) {
  const rows = await db
    .prepare(`SELECT * FROM usage_records WHERE device_id = ? ORDER BY started_at DESC LIMIT 200`)
    .bind(deviceId)
    .all();
  return rows.results ?? [];
}

export async function insertUsage(
  db: D1Database,
  rec: {
    id: string;
    deviceId: string;
    startedAt: number;
    endedAt: number;
    durationMs: number;
    maxA: number;
    maxB: number;
    stops: number;
    waves: string;
    note: string;
    tag: string;
    now: number;
  },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO usage_records
        (id, device_id, started_at, ended_at, duration_ms, max_a, max_b, stops, waves, note, tag, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      rec.id,
      rec.deviceId,
      rec.startedAt,
      rec.endedAt,
      rec.durationMs,
      rec.maxA,
      rec.maxB,
      rec.stops,
      rec.waves,
      rec.note,
      rec.tag,
      rec.now,
    )
    .run();
}
