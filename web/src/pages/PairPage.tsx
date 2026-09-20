import { Button } from "../components/ui/button";
import { Text } from "../components/ui/text";
import { NavLink } from "react-router-dom";
import { ConnectActions } from "../components/ConnectActions";
import { PairingCard } from "../components/PairingCard";
import { PageHeader } from "../layout/PageHeader";
import { NeedDevice } from "../app/LegacyAdminRedirect";
import { useDeviceState } from "../app/DeviceProvider";
import { qrPayload } from "../lib/protocol";
import { useConsole } from "../state/ConsoleProvider";
import { useTranslation } from "react-i18next";

export function PairPage() {
  const { t } = useTranslation();
  const { device, loading, error } = useDeviceState();
  const { relay } = useConsole();
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  if (loading && !device) return <Text variant="secondary">{t("device.loadOne")}</Text>;
  if (error) {
    return (
      <div className="flex flex-col gap-3">
        <Text variant="body">{t("device.missing")}</Text>
        <NavLink to="/admin/devices">
          <Button size="sm">{t("device.back")}</Button>
        </NavLink>
      </div>
    );
  }
  if (!device) return <NeedDevice title={t("nav.pair")} />;

  const sessionId = device.session_id;
  const qrUrl = qrPayload(origin, sessionId);
  const appOnline = relay.state === "paired" || device.status === "online";

  return (
    <>
      <PageHeader
        title={t("pair.title")}
        description={t("pair.desc", { name: device.name })}
        actions={
          <ConnectActions
            state={relay.state}
            onConnect={relay.connect}
            onDisconnect={relay.disconnect}
          />
        }
      />

      <section className="dg-panel grid gap-2 px-5 py-4 sm:grid-cols-2">
        <Meta label={t("control.device")} value={device.name} />
        <Meta label={t("pair.status")} value={appOnline ? t("device.online") : t("device.offline")} />
        <Meta label="Device ID" value={device.id} mono />
        <Meta label="Session ID" value={device.session_id} mono />
      </section>

      {relay.state !== "paired" ? (
        <section className="dg-panel px-5 py-4">
          <Text variant="body" bold>
            {relay.state === "connected" || relay.state === "connecting"
              ? t("pair.waitApp")
              : t("pair.connectFirst")}
          </Text>
          <Text variant="secondary" size="sm">
            {t("pair.hint")}
          </Text>
        </section>
      ) : null}

      {relay.state === "paired" ? (
        <section className="dg-panel flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <Text variant="body" bold>
              {t("pair.appOn")}
            </Text>
            <Text variant="secondary" size="sm">
              {relay.deviceName ?? relay.slotId ?? t("pair.joined")} · {t("pair.toConsole")}
            </Text>
          </div>
          <NavLink to={`/admin/devices/${device.id}`}>
            <Button>{t("pair.goConsole")}</Button>
          </NavLink>
        </section>
      ) : null}

      <section className="dg-panel p-6">
        <PairingCard qrUrl={qrUrl} waiting={!appOnline} />
      </section>
    </>
  );
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <Text variant="secondary" size="xs">
        {label}
      </Text>
      <p className={`mt-1 break-all text-sm ${mono ? "font-mono" : "font-medium"}`}>{value}</p>
    </div>
  );
}
