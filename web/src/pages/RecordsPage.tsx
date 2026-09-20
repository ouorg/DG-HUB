import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDeviceState } from "../app/DeviceProvider";
import { NeedDevice } from "../app/LegacyAdminRedirect";
import { PageHeader } from "../layout/PageHeader";
import { adminApi, type Activity, type UsageRecord } from "../lib/api/admin";
import { formatClock, formatDuration } from "../lib/records";
import { useTranslation } from "react-i18next";

type Row =
  | { kind: "session"; key: string; rec: UsageRecord }
  | { kind: "activity"; key: string; at: number; label: string };

export function RecordsPage() {
  const { t } = useTranslation();
  const { device, loading, error } = useDeviceState();
  const [rows, setRows] = useState<Row[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    async (before?: number) => {
      if (!device) return;
      setBusy(true);
      setLoadError(null);
      try {
        const [usage, acts] = await Promise.all([
          adminApi.usage(device.id, before),
          adminApi.activities(device.id, before),
        ]);
        const merged: Row[] = [
          ...usage.items.map((rec) => ({ kind: "session" as const, key: `s-${rec.id}`, rec })),
          ...acts.items.map((a) => ({
            kind: "activity" as const,
            key: `a-${a.id}`,
            at: a.created_at,
            label: activityLabel(a),
          })),
        ].sort((x, y) => ts(y) - ts(x));
        setRows((prev) => (before ? [...prev, ...merged] : merged));
        setHasMore(usage.hasMore || acts.hasMore);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [device],
  );

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !device) return <p className="text-sm text-[var(--muted)]">{t("common.loading")}</p>;
  if (error) {
    return (
      <Link to="/admin/devices">{t("device.missing")}，{t("common.back")}</Link>
    );
  }
  if (!device) return <NeedDevice title={t("nav.records")} />;

  const cursor = rows.length ? ts(rows[rows.length - 1]!) : undefined;

  return (
    <>
      <PageHeader title={t("records.title")} description={t("records.desc", { name: device.name })} />
      {loadError ? <p className="mb-3 text-sm text-[var(--danger)]">{loadError}</p> : null}
      {rows.length === 0 && !busy ? (
        <p className="rounded-[12px] border border-dashed border-[var(--border)] px-4 py-12 text-center text-sm text-[var(--muted)]">
          {t("records.empty2")}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--border)]">
          {rows.map((row) =>
            row.kind === "session" ? (
              <li key={row.key} className="py-3 text-sm">
                <p className="font-medium">
                  {t("records.session")} · {formatDuration(row.rec.durationMs)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--muted)] opacity-70">
                  {formatClock(row.rec.startedAt)} – {formatClock(row.rec.endedAt)} ·{" "}
                  {t("records.max", { a: row.rec.maxA, b: row.rec.maxB })}
                  {row.rec.stops ? ` · ${t("records.stops", { n: row.rec.stops })}` : ""}
                  {row.rec.waves.length ? ` · ${t("records.waves", { n: row.rec.waves.length })}` : ""}
                  {row.rec.note ? ` · ${row.rec.note}` : ""}
                </p>
              </li>
            ) : (
              <li key={row.key} className="py-3 text-sm">
                <p className="font-medium">{t(`records.action.${row.label}`)}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)] opacity-70">{formatClock(row.at)}</p>
              </li>
            ),
          )}
        </ul>
      )}
      {hasMore ? (
        <button
          type="button"
          disabled={busy}
          className="mt-4 text-sm text-[var(--muted)]"
          onClick={() => void load(cursor)}
        >
          {busy ? t("common.loading") : t("records.more")}
        </button>
      ) : null}
    </>
  );
}

function ts(row: Row): number {
  return row.kind === "session" ? row.rec.startedAt : row.at;
}

function activityLabel(a: Activity): string {
  return a.action;
}
