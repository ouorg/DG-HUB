import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../../layout/PageHeader";
import { adminApi, type Device, type CreatedMcpGrant, type McpGrant } from "../../lib/api/admin";

const PRESETS: { key: string; count?: number; ms: number | null }[] = [
  { key: "share.hours", count: 1, ms: 60 * 60 * 1000 },
  { key: "share.hours", count: 6, ms: 6 * 60 * 60 * 1000 },
  { key: "share.hours", count: 24, ms: 24 * 60 * 60 * 1000 },
  { key: "share.days", count: 7, ms: 7 * 24 * 60 * 60 * 1000 },
  { key: "mcp.permanent", ms: null },
];

const PERMS = [
  { id: "device.control.strength", key: "mcp.permStrength" },
  { id: "device.control.wave", key: "mcp.permWave" },
  { id: "device.control.stop", key: "mcp.permStop" },
];

export function McpPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const pre = params.get("device") ?? "";
  const [grants, setGrants] = useState<McpGrant[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [name, setName] = useState(t("mcp.defaultName"));
  const [scope, setScope] = useState<"all" | "devices">(pre ? "devices" : "all");
  const [selected, setSelected] = useState<string[]>(pre ? [pre] : []);
  const [preset, setPreset] = useState(2);
  const [capA, setCapA] = useState(40);
  const [capB, setCapB] = useState(40);
  const [capStep, setCapStep] = useState(10);
  const [capRpm, setCapRpm] = useState(30);
  const [capWaveS, setCapWaveS] = useState(30);
  const [perms, setPerms] = useState<string[]>(PERMS.map((p) => p.id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedMcpGrant | null>(null);

  async function load() {
    const [g, d] = await Promise.all([adminApi.mcpGrants(), adminApi.devices()]);
    setGrants(g.grants);
    setDevices(d.devices);
  }

  useEffect(() => {
    void load().catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);

  function toggleDevice(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function create() {
    setBusy(true);
    setErr(null);
    try {
      const ms = PRESETS[preset]?.ms;
      const row = await adminApi.createMcpGrant({
        name,
        scope,
        deviceIds: scope === "devices" ? selected : [],
        permissions: perms,
        expiresAt: ms == null ? null : Date.now() + ms,
        capA,
        capB,
        capStep,
        capRpm,
        capWaveS,
      });
      setCreated(row);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    if (!window.confirm(t("mcp.revokeConfirm"))) return;
    setBusy(true);
    try {
      await adminApi.revokeMcpGrant(id);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const sample = created
    ? JSON.stringify(
        {
          mcpServers: {
            "dg-hub": {
              url: created.url,
              headers: { Authorization: `Bearer ${created.token}` },
            },
          },
        },
        null,
        2,
      )
    : "";

  return (
    <>
      <PageHeader title={t("mcp.title")} description={t("mcp.desc2")} />
      {err ? <p className="mb-3 text-sm text-[var(--danger)]">{err}</p> : null}

      <section className="rounded-[12px] border border-[var(--border)] p-4">
        <h2 className="text-base font-semibold">{t("mcp.new")}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            {t("mcp.name")}
            <input className="mt-1 w-full rounded-[10px] border border-[var(--border)] px-3 py-2" value={name} onChange={(e) => setName(e.currentTarget.value)} />
          </label>
          <label className="text-sm">
            {t("mcp.ttl")}
            <select className="mt-1 w-full rounded-[10px] border border-[var(--border)] px-3 py-2" value={preset} onChange={(e) => setPreset(Number(e.currentTarget.value))}>
              {PRESETS.map((p, i) => (
                <option key={`${p.key}-${p.count ?? "never"}`} value={i}>
                  {p.count == null ? t(p.key) : t(p.key, { count: p.count })}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" checked={scope === "all"} onChange={() => setScope("all")} />
            {t("mcp.all")}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={scope === "devices"} onChange={() => setScope("devices")} />
            {t("mcp.devices")}
          </label>
        </div>
        {scope === "devices" ? (
          <ul className="mt-2 max-h-40 overflow-auto rounded-[10px] border border-[var(--border)] p-2 text-sm">
            {devices.map((d) => (
              <li key={d.id}>
                <label className="flex items-center gap-2 py-1">
                  <input type="checkbox" checked={selected.includes(d.id)} onChange={() => toggleDevice(d.id)} />
                  {d.name}
                </label>
              </li>
            ))}
            {devices.length === 0 ? <li className="text-[var(--muted)]">{t("mcp.noDevices")}</li> : null}
          </ul>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          {PERMS.map((p) => (
            <label key={p.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={perms.includes(p.id)}
                onChange={() =>
                  setPerms((prev) => (prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]))
                }
              />
              {t(p.key)}
            </label>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4 text-sm">
          <Num label={t("mcp.capA")} value={capA} max={200} onChange={setCapA} />
          <Num label={t("mcp.capB")} value={capB} max={200} onChange={setCapB} />
          <Num label={t("mcp.capStep")} value={capStep} max={40} onChange={setCapStep} />
          <Num label={t("mcp.capRpm")} value={capRpm} max={600} onChange={setCapRpm} />
          <Num label={t("mcp.capWaveS")} value={capWaveS} max={120} onChange={setCapWaveS} />
        </div>
        <button
          type="button"
          disabled={busy}
          className="mt-4 rounded-[10px] bg-[var(--primary)] px-4 py-2 text-sm text-[var(--primary-fg)] disabled:opacity-50"
          onClick={() => void create()}
        >
          {busy ? "…" : t("mcp.issue")}
        </button>
      </section>

      {created ? (
        <section className="mt-4 rounded-[12px] border border-[var(--border)] p-4">
          <p className="text-sm font-medium">{t("mcp.tokenOnce2")}</p>
          <p className="mt-2 break-all font-mono text-xs">URL {created.url}</p>
          <p className="mt-1 break-all font-mono text-xs">Token {created.token}</p>
          <pre className="mt-3 overflow-auto rounded-[10px] bg-[var(--bg-muted)] p-3 text-xs">{sample}</pre>
          <button type="button" className="mt-2 text-sm" onClick={() => void navigator.clipboard.writeText(sample)}>
            {t("mcp.copyConfig")}
          </button>
          <button type="button" className="ml-3 text-sm text-[var(--muted)]" onClick={() => setCreated(null)}>
            {t("common.close")}
          </button>
        </section>
      ) : null}

      <ul className="mt-6 flex flex-col gap-2">
        {grants.map((g) => (
          <li key={g.id} className="rounded-[12px] border border-[var(--border)] px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{g.name}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {g.scope === "all" ? t("mcp.allDevices") : t("mcp.deviceCount", { count: g.deviceIds.length })} · A{g.capA}/B{g.capB} {t("mcp.capStep")}{g.capStep} ·{" "}
                  {g.revoked ? t("mcp.statusRevoked") : g.expired ? t("mcp.statusExpired") : g.expiresAt ? new Date(g.expiresAt).toLocaleString() : t("mcp.permanent")}
                </p>
              </div>
              {!g.revoked && !g.expired ? (
                <button type="button" className="text-[var(--danger)]" onClick={() => void revoke(g.id)}>
                  {t("mcp.revoke")}
                </button>
              ) : null}
            </div>
          </li>
        ))}
        {grants.length === 0 ? <li className="text-sm text-[var(--muted)]">{t("mcp.noGrants")}</li> : null}
      </ul>
    </>
  );
}

function Num({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={0}
        max={max}
        className="mt-1 w-full rounded-[10px] border border-[var(--border)] px-3 py-2"
        value={value}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
    </label>
  );
}
