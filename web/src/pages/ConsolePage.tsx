import { Button } from "../components/ui/button";
import { QrCode } from "@phosphor-icons/react";
import { NavLink } from "react-router-dom";
import { NeedDevice } from "../app/LegacyAdminRedirect";
import { useDeviceState } from "../app/DeviceProvider";
import { EmptyState } from "../components/EmptyState";
import { StrengthPanel } from "../components/StrengthPanel";
import { PageHeader } from "../layout/PageHeader";
import { adminApi } from "../lib/api/admin";
import { formatDuration } from "../lib/records";
import { useAdminConsole as useConsole } from "../state/AdminConsoleBridge";
import { useTranslation } from "react-i18next";

export function ConsolePage() {
  const { t } = useTranslation();
  const { device, loading, error } = useDeviceState();
  const { relay, strength, recorder, pulse, canControl, emergencyStop, requirePaired, settings, patchSettings } =
    useConsole();

  if (loading && !device) return <p className="text-sm text-[var(--muted)]">{t("device.loadOne")}</p>;
  if (error) {
    return (
      <EmptyState
        icon={QrCode}
        title={t("device.missing")}
        description={error}
        action={{ label: t("device.back"), to: "/admin/devices" }}
      />
    );
  }
  if (!device) return <NeedDevice title={t("nav.console")} />;

  const paired = relay.state === "paired";
  const online = paired || device.status === "online";
  const waitHint = !paired
    ? t("control.waitApp")
    : !relay.slotId
      ? t("control.waitCoyote")
      : null;

  return (
    <>
      <PageHeader
        title={device.name}
        description={`${online ? "● " : "○ "}${online ? t("device.online") : t("device.offline")} · Session ${device.session_id}`}
        actions={
          <div className="flex gap-2">
            {relay.state === "disconnected" || relay.state === "error" || relay.state === "idle" ? (
              <Button size="sm" onClick={() => relay.connect()}>
                {t("control.reconnect")}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (!requirePaired()) return;
                pulse.stop();
                void adminApi.logActivity(device.id, "stop");
              }}
            >
              {t("control.stopWave")}
            </Button>
            <NavLink to={`/admin/devices/${device.id}/pair`}>
              <Button variant="secondary" size="sm">
                {t("control.goPair")}
              </Button>
            </NavLink>
          </div>
        }
      />
      {waitHint ? <p className="mb-4 text-sm text-[var(--muted)]">{waitHint}</p> : null}
      <section className="dg-kpi sm:grid-cols-4">
        <Stat label={t("control.device")} value={relay.deviceName ?? device.name} />
        <Stat label={t("control.duration")} value={recorder.live ? formatDuration(Date.now() - recorder.live.startedAt) : "—"} />
        <Stat label="A" value={String(strength.local.a)} />
        <Stat label="B" value={String(strength.local.b)} />
      </section>
      <StrengthPanel
        a={strength.local.a}
        b={strength.local.b}
        aLimit={strength.limits.a}
        bLimit={strength.limits.b}
        canControl={canControl}
        onSet={strength.setChannel}
        onNudge={strength.nudge}
        onStop={emergencyStop}
        onBlocked={requirePaired}
        showStop
        split
        linkAB={settings.linkAB}
        onToggleLink={() => patchSettings({ linkAB: !settings.linkAB })}
        pulseA={pulse.active.A}
        pulseB={pulse.active.B}
      />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="dg-muted text-xs">{label}</div>
      <div className="mt-1 text-lg font-medium text-[var(--dg-gold)]">{value}</div>
    </div>
  );
}
