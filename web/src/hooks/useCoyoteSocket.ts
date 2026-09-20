import { useCallback, useEffect, useRef, useState } from "react";
import {
  isServerFrame,
  pickDevice,
  qrPayload,
  readIntensity,
  relayWsUrl,
  rpcReq,
  type RemoteDevice,
  type RpcReq,
  type ServerFrame,
} from "../lib/protocol";
import i18n from "../i18n";

export type ConnState =
  | "idle"
  | "connecting"
  | "connected"
  | "paired"
  | "disconnected"
  | "error";

export interface RelayEvent {
  kind: "info" | "success" | "warning" | "error";
  title: string;
  description?: string;
}

export interface StrengthFeedback {
  a: number;
  b: number;
  aLimit: number;
  bLimit: number;
}

const EMPTY_STRENGTH: StrengthFeedback = {
  a: 0,
  b: 0,
  aLimit: 200,
  bLimit: 200,
};

function defaultRelayOrigin(): string {
  if (import.meta.env.DEV) {
    return import.meta.env.VITE_RELAY_ORIGIN || "http://127.0.0.1:8787";
  }
  return window.location.origin;
}

function deepMerge(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const cur = out[key];
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      cur &&
      typeof cur === "object" &&
      !Array.isArray(cur)
    ) {
      out[key] = deepMerge(
        cur as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else {
      out[key] = value;
    }
  }
  return out;
}

function asDevices(value: unknown): RemoteDevice[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (d): d is RemoteDevice =>
      Boolean(d) &&
      typeof d === "object" &&
      typeof (d as RemoteDevice).slotId === "string",
  );
}

export function useCoyoteSocket(
  onEvent: (event: RelayEvent) => void,
  sessionId?: string | null,
) {
  const [state, setState] = useState<ConnState>("idle");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [appId, setAppId] = useState<string | null>(null);
  const [devices, setDevices] = useState<RemoteDevice[]>([]);
  const [strength, setStrength] = useState<StrengthFeedback>(EMPTY_STRENGTH);
  const [error, setError] = useState<string | null>(null);
  const [relayOrigin] = useState(defaultRelayOrigin);

  const wsRef = useRef<WebSocket | null>(null);
  const appIdRef = useRef<string | null>(null);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const emit = useCallback((event: RelayEvent) => {
    onEventRef.current(event);
  }, []);

  const applyDeviceList = useCallback((list: RemoteDevice[]) => {
    setDevices(list);
    const coyote = pickDevice(list);
    if (coyote) setStrength(readIntensity(coyote));
  }, []);

  const handleFrame = useCallback(
    (frame: ServerFrame) => {
      if (frame.type === "heartbeat" || frame.type === "pong") return;

      if (frame.type === "hello" && frame.clientId) {
        setTargetId(frame.clientId);
        setState("connected");
        emit({ kind: "info", title: i18n.t("relay.connected") });
        return;
      }

      if (frame.type === "client_attached" && frame.clientId) {
        setAppId(frame.clientId);
        appIdRef.current = frame.clientId;
        setState("paired");
        emit({ kind: "success", title: i18n.t("relay.appOn") });
        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "message",
              clientId: frame.clientId,
              data: rpcReq("devices.get"),
            }),
          );
        }
        return;
      }

      if (frame.type === "client_disconnected") {
        if (frame.clientId === appIdRef.current) {
          setAppId(null);
          appIdRef.current = null;
          setDevices([]);
          setStrength(EMPTY_STRENGTH);
          setState("connected");
          emit({ kind: "warning", title: i18n.t("relay.appOff") });
        }
        return;
      }

      if (frame.type === "idle_timeout") {
        emit({
          kind: "warning",
          title: i18n.t("relay.idle"),
          description: i18n.t("relay.idleHint"),
        });
        return;
      }

      if (frame.type === "error") {
        emit({
          kind: "error",
          title: i18n.t("relay.error"),
          description: String(frame.code ?? frame.message ?? ""),
        });
        return;
      }

      if (frame.type === "message") {
        const data = frame.data as Record<string, unknown> | undefined;
        if (!data || typeof data !== "object") return;

        if (data.t === "ev" && data.ev === "devices.snapshot") {
          applyDeviceList(asDevices(data.devices));
          return;
        }

        if (data.t === "ev" && data.ev === "devices.patch") {
          const added = asDevices(data.added);
          const removed = new Set(
            (Array.isArray(data.removed) ? data.removed : []).map(String),
          );
          setDevices((prev) => {
            const next = prev.filter((d) => !removed.has(d.slotId)).concat(added);
            const coyote = pickDevice(next);
            if (coyote) setStrength(readIntensity(coyote));
            return next;
          });
          return;
        }

        if (data.t === "ev" && data.ev === "slots.patch") {
          const slots = asDevices(data.slots);
          setDevices((prev) => {
            const map = new Map(prev.map((d) => [d.slotId, d]));
            for (const slot of slots) {
              const cur = map.get(slot.slotId) ?? {
                slotId: slot.slotId,
                name: slot.name ?? slot.slotId,
                type: slot.type ?? "",
                props: {},
                slotState: {},
              };
              map.set(slot.slotId, {
                ...cur,
                ...slot,
                props: deepMerge(cur.props ?? {}, slot.props ?? {}),
                slotState: deepMerge(cur.slotState ?? {}, slot.slotState ?? {}),
              });
            }
            const next = [...map.values()];
            const coyote = pickDevice(next);
            if (coyote) setStrength(readIntensity(coyote));
            return next;
          });
          return;
        }

        if (data.t === "resp" && data.result != null) {
          const result = data.result;
          if (Array.isArray(result)) applyDeviceList(asDevices(result));
          else if (typeof result === "object") {
            const list = (result as { devices?: unknown }).devices;
            if (Array.isArray(list)) applyDeviceList(asDevices(list));
          }
          return;
        }

        if (data.t === "ev" && data.ev === "custom.action") {
          emit({
            kind: "info",
            title: i18n.t("relay.appFeedback"),
            description: i18n.t("relay.action", { action: String(data.action) }),
          });
        }
      }
    },
    [applyDeviceList, emit],
  );

  const disconnect = useCallback(() => {
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws && ws.readyState < WebSocket.CLOSING) ws.close(1000, "client");
    setTargetId(null);
    setAppId(null);
    appIdRef.current = null;
    setDevices([]);
    setStrength(EMPTY_STRENGTH);
    setError(null);
    setState("idle");
  }, []);

  const connect = useCallback(() => {
    if (!sessionId) {
      emit({
        kind: "error",
        title: i18n.t("relay.noDevice"),
        description: i18n.t("relay.noDeviceHint"),
      });
      return;
    }
    disconnect();
    setState("connecting");
    setError(null);

    const url = `${relayWsUrl(relayOrigin)}?sid=${encodeURIComponent(sessionId)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;
    let hello = false;

    const timer = window.setTimeout(() => {
      if (hello || wsRef.current !== ws) return;
      ws.close();
      setError(i18n.t("relay.helloTimeout"));
      emit({ kind: "error", title: i18n.t("relay.timeout"), description: i18n.t("relay.noHello") });
      setState("idle");
    }, 8000);

    ws.onmessage = (ev) => {
      if (wsRef.current !== ws) return;
      if (typeof ev.data !== "string") return;
      try {
        const parsed: unknown = JSON.parse(ev.data);
        if (isServerFrame(parsed)) {
          if (parsed.type === "hello") {
            hello = true;
            window.clearTimeout(timer);
          }
          handleFrame(parsed);
        }
      } catch {
        emit({ kind: "error", title: i18n.t("relay.fail"), description: i18n.t("relay.badJson") });
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      window.clearTimeout(timer);
      setError(i18n.t("relay.wsFail"));
      emit({
        kind: "error",
        title: i18n.t("relay.fail"),
        description: i18n.t("relay.upgradeFailed", { url }),
      });
      setState("idle");
    };

    ws.onclose = () => {
      window.clearTimeout(timer);
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      setState((prev) => (prev === "idle" || prev === "connecting" ? "idle" : "disconnected"));
    };
  }, [disconnect, emit, handleFrame, relayOrigin, sessionId]);

  useEffect(() => {
    return () => {
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws && ws.readyState < WebSocket.CLOSING) ws.close(1000, "unmount");
    };
  }, []);

  const sendRpc = useCallback((req: RpcReq) => {
    const ws = wsRef.current;
    const clientId = appIdRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !clientId) return false;
    ws.send(
      JSON.stringify({
        type: "message",
        clientId,
        data: req,
      }),
    );
    return true;
  }, []);

  const qrUrl = targetId ? qrPayload(relayOrigin, targetId) : null;
  const slotId = pickDevice(devices)?.slotId ?? null;
  const deviceName = pickDevice(devices)?.name ?? null;

  useEffect(() => {
    if (state !== "paired" || slotId) return;
    const tick = () => sendRpc(rpcReq("devices.get"));
    tick();
    const id = window.setInterval(tick, 2500);
    return () => window.clearInterval(id);
  }, [sendRpc, slotId, state]);

  return {
    state,
    targetId,
    appId,
    slotId,
    deviceName,
    devices,
    strength,
    error,
    relayOrigin,
    qrUrl,
    connect,
    disconnect,
    sendRpc,
  };
}
