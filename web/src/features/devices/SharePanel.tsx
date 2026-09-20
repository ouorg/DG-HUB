import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { adminApi, type CreatedShare, type ShareRecord } from "../../lib/api/admin";

const PERMS: { id: string; key: string }[] = [
  { id: "device.control", key: "share.permFull" },
  { id: "device.control.strength", key: "share.permStrength" },
  { id: "device.control.wave", key: "share.permWave" },
  { id: "device.control.stop", key: "share.permStop" },
  { id: "device.pair.read", key: "share.permPair" },
];

const PRESETS: { key: string; count?: number; ms: number | null }[] = [
  { key: "share.hours", count: 1, ms: 60 * 60 * 1000 },
  { key: "share.hours", count: 6, ms: 6 * 60 * 60 * 1000 },
  { key: "share.hours", count: 24, ms: 24 * 60 * 60 * 1000 },
  { key: "share.days", count: 7, ms: 7 * 24 * 60 * 60 * 1000 },
  { key: "share.never", ms: null },
];

export function SharePanel({ deviceId }: { deviceId: string }) {
  const { t } = useTranslation();
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [password, setPassword] = useState("");
  const [preset, setPreset] = useState(2);
  const [perms, setPerms] = useState<string[]>(["device.control"]);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreatedShare | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await adminApi.listShares(deviceId);
    setShares(res.shares);
  }

  useEffect(() => {
    void load().catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);

  function togglePerm(id: string) {
    setPerms((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  async function create() {
    setBusy(true);
    setErr(null);
    try {
      const ms = PRESETS[preset]?.ms;
      const body = {
        password: password || undefined,
        expiresAt: ms == null ? null : Date.now() + ms,
        permissions: perms.length ? perms : ["device.control"],
      };
      const row = await adminApi.createShare(deviceId, body);
      setCreated(row);
      setPassword("");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    if (!window.confirm(t("share.revokeConfirm"))) return;
    setBusy(true);
    try {
      await adminApi.revokeShare(deviceId, id);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 rounded-[12px] border border-[var(--border)] p-4">
      <h2 className="text-base font-semibold">{t("share.title")}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{t("share.blurb")}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map((p, i) => (
          <button
            key={`${p.key}-${p.count ?? "never"}`}
            type="button"
            className={`rounded-full px-3 py-1 text-sm ${i === preset ? "bg-[var(--primary)] text-[var(--primary-fg)]" : "bg-[var(--bg-muted)]"}`}
            onClick={() => setPreset(i)}
          >
            {p.count == null ? t(p.key) : t(p.key, { count: p.count })}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        {PERMS.map((p) => (
          <label key={p.id} className="flex items-center gap-1.5">
            <input type="checkbox" checked={perms.includes(p.id)} onChange={() => togglePerm(p.id)} />
            {t(p.key)}
          </label>
        ))}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="password"
          className="flex-1 rounded-[10px] border border-[var(--border)] px-3 py-2 text-sm"
          placeholder={t("share.passwordPlaceholder")}
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
        />
        <button
          type="button"
          disabled={busy}
          className="rounded-[10px] bg-[var(--primary)] px-4 py-2 text-sm text-[var(--primary-fg)]"
          onClick={() => void create()}
        >
          {t("share.create")}
        </button>
      </div>
      {err ? <p className="mt-2 text-sm text-[var(--danger)]">{err}</p> : null}

      {created ? (
        <div className="mt-4 rounded-[10px] bg-[var(--bg-muted)] p-3 text-sm">
          <p className="font-medium">{t("share.once")}</p>
          <p className="mt-1 break-all font-mono text-xs">{created.url}</p>
          <button
            type="button"
            className="mt-2 rounded-lg border px-3 py-1"
            onClick={() => void navigator.clipboard.writeText(created.url)}
          >
            {t("common.copy")}
          </button>
          <button type="button" className="ml-2 text-[var(--muted)]" onClick={() => setCreated(null)}>
            {t("common.close")}
          </button>
        </div>
      ) : null}

      <ul className="mt-4 divide-y text-sm">
        {shares.length === 0 ? <li className="py-3 text-[var(--muted)] opacity-70">{t("share.empty")}</li> : null}
        {shares.map((s) => {
          const status = s.revoked ? t("share.revoked") : s.expired ? t("share.expired") : t("share.statusOk");
          return (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p>
                  {status}
                  {s.passwordProtected ? ` · ${t("share.hasPassword")}` : ` · ${t("share.noPassword")}`}
                </p>
                <p className="text-xs text-[var(--muted)] opacity-70">
                  {s.expiresAt ? new Date(s.expiresAt).toLocaleString() : t("share.never")} · {s.permissions.join(", ")}
                </p>
              </div>
              {!s.revoked ? (
                <button type="button" disabled={busy} className="text-[var(--danger)]" onClick={() => void revoke(s.id)}>
                  {t("share.revoke")}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
