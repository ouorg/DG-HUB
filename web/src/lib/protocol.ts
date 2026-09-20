import {
  V4Channel,
  addIntensity,
  clearOperate,
  pulseOp,
  resetIntensity,
  tileFrames,
  type RpcReq,
  type V4ChannelId,
} from "../../../shared/protocol/v4";

export const QR_LANDING = "https://dungeon-lab.cn/s/";
export const STRENGTH_THROTTLE_MS = 120;
export const MAX_STRENGTH = 200;
export const MAX_STRENGTH_STEP = 40;
export const FRAME_MS = 100;
export const LOOP_BATCH_S = 30;
export const LOOP_OVERLAP_S = 0.3;

// V4 wire primitives live in shared/protocol so the browser console and the
// Worker (MCP + Session DO) encode identical frames.
export { V4Channel, addIntensity, clearOperate, pulseOp, resetIntensity, tileFrames };
export type { RpcReq, V4ChannelId };

export interface ServerFrame {
  type: string;
  clientId?: string;
  data?: unknown;
  ts?: number;
  code?: string;
  message?: string;
}

export interface RpcResp {
  t: "resp";
  reqId: string;
  result?: unknown;
  error?: string;
}

export interface EvFrame {
  t: "ev";
  ev: string;
  [key: string]: unknown;
}

export interface RemoteDevice {
  id?: number;
  slotId: string;
  name: string;
  type: string;
  props?: Record<string, unknown>;
  slotState?: Record<string, unknown>;
}

export function wsOrigin(origin: string): string {
  return origin.replace(/^http/, "ws").replace(/\/$/, "");
}

/** Control side: the official example uses `wss://host/v4`. */
export function relayWsUrl(origin: string): string {
  return `${wsOrigin(origin)}/v4`;
}

/** APP side: the official example uses `wss://host/v4/?tid=`. */
export function appWsUrl(origin: string, targetId: string): string {
  return `${wsOrigin(origin)}/v4/?tid=${encodeURIComponent(targetId)}`;
}

export function qrPayload(origin: string, targetId: string): string {
  return `${QR_LANDING}?v=1&action=socket&url=${encodeURIComponent(appWsUrl(origin, targetId))}`;
}

export function rpcReq(m: string, data?: unknown): RpcReq {
  return { t: "req", reqId: crypto.randomUUID(), m, data };
}

export function pickDevice(list: RemoteDevice[]): RemoteDevice | undefined {
  return (
    list.find((d) => d.type === "COYOTE_030" || d.type === "COYOTE_020") ??
    list.find((d) => Boolean(d.slotId))
  );
}

export function isServerFrame(value: unknown): value is ServerFrame {
  return Boolean(
    value && typeof value === "object" && typeof (value as ServerFrame).type === "string",
  );
}

export function readIntensity(device: RemoteDevice): {
  a: number;
  b: number;
  aLimit: number;
  bLimit: number;
} {
  const props = device.props ?? {};
  const state = device.slotState ?? {};
  const channelA = (state.channelA ?? {}) as Record<string, unknown>;
  const channelB = (state.channelB ?? {}) as Record<string, unknown>;
  return {
    a: num(props.intensityA) || num(channelA.intensity),
    b: num(props.intensityB) || num(channelB.intensity),
    aLimit: num(channelA.intensityMax, 200),
    bLimit: num(channelB.intensityMax, 200),
  };
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
