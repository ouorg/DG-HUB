import i18n from "../i18n";

const KEY = "dg-hub-records-v1";

/** Stable record tags; labels live in i18n (`record.tag.*`). Old zh values migrate on load. */
export type RecordTag = "practice" | "official" | "";

/** `practice` / `official` / `""` */
export const RECORD_TAGS: readonly RecordTag[] = ["", "practice", "official"];

export interface SessionRecord {
  id: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  maxA: number;
  maxB: number;
  stops: number;
  waves: string[];
  note: string;
  tag: RecordTag;
}

function migrateTag(tag: unknown): RecordTag {
  if (tag === "practice" || tag === "official" || tag === "") return tag;
  if (tag === i18n.t("record.tag.practice")) return "practice";
  if (tag === i18n.t("record.tag.official")) return "official";
  return "";
}

function migrate(rec: SessionRecord): SessionRecord {
  return { ...rec, tag: migrateTag(rec.tag) };
}

export function loadRecords(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SessionRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(migrate);
  } catch {
    return [];
  }
}

function persist(list: SessionRecord[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function upsertRecord(list: SessionRecord[], rec: SessionRecord): SessionRecord[] {
  const i = list.findIndex((r) => r.id === rec.id);
  const next = i >= 0 ? list.map((r) => (r.id === rec.id ? rec : r)) : [rec, ...list];
  persist(next);
  return next;
}

export function deleteRecord(list: SessionRecord[], id: string): SessionRecord[] {
  const next = list.filter((r) => r.id !== id);
  persist(next);
  return next;
}

export function clearAllRecords() {
  persist([]);
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return i18n.t("record.durationFormat", {
    hours: h,
    minutes: m,
    seconds: s,
  });
}

export function formatClock(ts: number): string {
  return new Intl.DateTimeFormat(i18n.language, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ts));
}
