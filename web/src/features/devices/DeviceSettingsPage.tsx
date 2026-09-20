import { useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { NeedDevice } from "../../app/LegacyAdminRedirect";
import { useDeviceState } from "../../app/DeviceProvider";
import { StatusDot, formatLastSeen } from "../../components/StatusDot";
import { PageHeader } from "../../layout/PageHeader";
import { adminApi } from "../../lib/api/admin";
import { useConsole } from "../../state/ConsoleProvider";
import { SharePanel } from "./SharePanel";

export function DeviceSettingsPage() {
  const { t } = useTranslation();
  const { device, loading, error, refresh } = useDeviceState();
  const { relay } = useConsole();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (loading && !device) return <p className="text-sm text-[var(--muted)]">{t("deviceSettings.loading")}</p>;
  if (error) {
    return (
      <div>
        <p>{t("device.missing")}</p>
        <button type="button" className="mt-2 text-sm" onClick={() => nav("/admin/devices")}>
          {t("common.back")}
        </button>
      </div>
    );
  }
  if (!device) return <NeedDevice title={t("deviceSettings.title")} />;

  const display = name || device.name;
  const deviceId = device.id;
  const fallbackName = device.name;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.patchDevice(deviceId, { name: display.trim() || fallbackName });
      await refresh();
      setMsg(t("deviceSettings.saved"));
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(t("deviceSettings.deleteConfirm"))) return;
    setBusy(true);
    try {
      await adminApi.deleteDevice(deviceId);
      nav("/admin/devices");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title={t("deviceSettings.title")} description={device.name} />
      <dl className="mb-6 grid gap-3 text-sm sm:grid-cols-2">
        <Info label="Device ID" value={device.id} />
        <Info label="Session ID" value={device.session_id} />
        <Info
          label={t("deviceSettings.status")}
          value={
            <StatusDot online={device.status === "online" || relay.state === "paired"} />
          }
        />
        <Info label={t("device.lastSeen")} value={formatLastSeen(device.last_seen_at)} />
        <Info label={t("deviceSettings.controller")} value={relay.state} />
        <Info label={t("deviceSettings.app")} value={relay.appId ? t("deviceSettings.appOn") : t("deviceSettings.appOff")} />
      </dl>
      <form className="mb-8 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => void save(e)}>
        <input
          className="flex-1 rounded-[10px] border border-[var(--border)] px-3 py-2 text-sm"
          defaultValue={device.name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-[10px] bg-[var(--primary)] px-4 py-2 text-sm text-[var(--primary-fg)]"
        >
          {t("deviceSettings.saveName")}
        </button>
      </form>
      {msg ? <p className="mb-4 text-sm text-[var(--muted)]">{msg}</p> : null}
      <SharePanel deviceId={deviceId} />
      <p className="mt-4 text-sm">
        <NavLink className="underline" to={`/admin/mcp?device=${deviceId}`}>
          {t("mcp.issueThis")}
        </NavLink>
      </p>
      <section className="mt-8 rounded-[12px] border border-red-200 p-4">
        <p className="text-sm font-medium text-[var(--danger)]">{t("deviceSettings.danger")}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">{t("deviceSettings.dangerHint")}</p>
        <button
          type="button"
          disabled={busy}
          className="mt-3 rounded-[10px] bg-[var(--danger)] px-4 py-2 text-sm text-[var(--primary-fg)]"
          onClick={() => void remove()}
        >
          {t("deviceSettings.deleteDevice")}
        </button>
      </section>
    </>
  );
}

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-[var(--muted)] opacity-70">{label}</dt>
      <dd className="mt-0.5 break-all font-medium">{value}</dd>
    </div>
  );
}
