import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAppToast } from "../lib/toast";
import { useCoyoteSocket, type RelayEvent } from "../hooks/useCoyoteSocket";
import { usePulseHold } from "../hooks/usePulseHold";
import { useSessionRecorder } from "../hooks/useSessionRecorder";
import { useStrength } from "../hooks/useStrength";
import { loadSettings, saveSettings, type Settings } from "../lib/settings";
import i18n from "../i18n";
import { useDevice } from "../app/DeviceProvider";

export interface ConsoleValue {
  relay: ReturnType<typeof useCoyoteSocket>;
  strength: ReturnType<typeof useStrength>;
  pulse: ReturnType<typeof usePulseHold>;
  recorder: ReturnType<typeof useSessionRecorder> | null;
  settings: Settings;
  patchSettings?: (partial: Partial<Settings>) => void;
  canControl: boolean;
  requirePaired: () => boolean;
  emergencyStop: () => void;
}

const Ctx = createContext<ConsoleValue | null>(null);

export interface ConsoleProviderProps {
  /** Device session id to connect as controller. */
  sessionId: string | null;
  children: ReactNode;
  /** Other console roles keep local-only record tracking. */
  mode?: "admin" | "share";
}

export function ConsoleProvider({ sessionId, children, mode = "admin" }: ConsoleProviderProps) {
  const toast = useAppToast();
  const [settings, setSettings] = useState<Settings>(() => loadSettings());

  const onEvent = useCallback(
    (event: RelayEvent) => {
      toast.add({
        title: event.title,
        description: event.description,
        variant: event.kind,
      });
    },
    [toast],
  );

  const relay = useCoyoteSocket(onEvent, sessionId);
  const device = useDevice();

  useEffect(() => {
    if (!sessionId) {
      relay.disconnect();
      return;
    }
    relay.connect();
    return () => relay.disconnect();
    // connect/disconnect identities follow sessionId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const requirePaired = useCallback(() => {
    if (relay.state !== "paired") {
      toast.add({
        title: i18n.t("control.needPair"),
        description: i18n.t("control.needPairHint"),
        variant: "warning",
      });
      return false;
    }
    if (!relay.slotId) {
      toast.add({
        title: i18n.t("control.waitDevice"),
        description: i18n.t("control.waitDeviceHint"),
        variant: "warning",
      });
      return false;
    }
    return true;
  }, [relay.slotId, relay.state, toast]);

  const canControl = relay.state === "paired" && Boolean(relay.slotId);
  const remote = {
    ...relay.strength,
    aLimit: Math.min(relay.strength.aLimit || 200, settings.aCap),
    bLimit: Math.min(relay.strength.bLimit || 200, settings.bCap),
  };

  const pulse = usePulseHold({
    canControl,
    slotId: relay.slotId,
    sendRpc: relay.sendRpc,
  });

  const strength = useStrength({
    canControl,
    remote,
    slotId: relay.slotId,
    sendRpc: relay.sendRpc,
    linkAB: settings.linkAB,
    onBeforeStop: () => pulse.stop(),
    onBlocked: () => {
      requirePaired();
    },
  });

  const recorder = useSessionRecorder({
    paired: relay.state === "paired",
    a: strength.local.a,
    b: strength.local.b,
    autoSave: settings.autoSave,
    enabled: mode === "admin",
    deviceId: device?.id ?? null,
  });

  const emergencyStop = useCallback(() => {
    if (!canControl) {
      toast.add({ title: i18n.t("control.noDevice"), variant: "warning" });
      return;
    }
    if (strength.emergencyStop()) {
      if (mode === "admin") {
        recorder?.markStop();
      }
      toast.add({ title: i18n.t("control.stopped"), variant: "success" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canControl, mode, strength, toast]);

  const patchSettings = useCallback((partial: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveSettings(next);
      return next;
    });
  }, []);

  const value = useMemo<ConsoleValue>(() => {
    const base = {
      relay,
      strength,
      pulse,
      settings,
      canControl,
      requirePaired,
      emergencyStop,
    };
    return mode === "admin"
      ? { ...base, recorder, patchSettings }
      : { ...base, recorder: null };
  }, [
    canControl,
    emergencyStop,
    mode,
    patchSettings,
    pulse,
    recorder,
    relay,
    requirePaired,
    settings,
    strength,
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConsole(): ConsoleValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useConsole outside provider");
  return ctx;
}
