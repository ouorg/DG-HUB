/**
 * DG-LAB Socket V4 wire primitives. Shared by the browser console and the Worker
 * (MCP + Session DO) so the two control paths can never drift apart.
 *
 * Only the V4 subset actually used by this app is encoded here.
 */

export const V4Channel = { A: 0, B: 1 } as const;
export type V4ChannelId = (typeof V4Channel)[keyof typeof V4Channel];

export interface RpcReq {
  t: "req";
  reqId: string;
  m: string;
  data?: unknown;
}

export const OP = {
  /** AppendPulseData — immediate wave playback. */
  pulse: 0,
  /** AddIntensity — relative strength change. */
  add: 3,
  /** SetIntensity — only v=0 (zero) is honoured by the official APP. */
  reset: 7,
} as const;

export interface DeviceOpData {
  s: string;
  c: V4ChannelId;
  t: number;
  v?: number | string[];
  d?: number;
  im?: boolean;
}

/** New reqId per call. Browser uses crypto.randomUUID; Worker has crypto too. */
export function rpcReq(m: string, data?: unknown): RpcReq {
  return { t: "req", reqId: crypto.randomUUID(), m, data };
}

/** t=3 relative intensity. Absolute values are computed by the caller as target - current. */
export function addIntensity(slotId: string, channel: V4ChannelId, delta: number): RpcReq {
  return rpcReq("device.op", { s: slotId, c: channel, t: OP.add, v: delta });
}

/** t=7 v=0 — the only reliable way to zero a channel. */
export function resetIntensity(slotId: string, channel: V4ChannelId): RpcReq {
  return rpcReq("device.op", { s: slotId, c: channel, t: OP.reset, v: 0 });
}

/** t=0 AppendPulseData. `im: true` for immediate playback; duration in ms. */
export function sendPulse(
  slotId: string,
  channel: V4ChannelId,
  frames: string[],
  durationMs: number,
): RpcReq {
  return rpcReq("device.op", {
    s: slotId,
    c: channel,
    t: OP.pulse,
    d: durationMs,
    im: true,
    v: frames,
  });
}

/** `device.op.clear`, optionally narrowed to a slot and/or channel. */
export function clearOperate(slotId?: string, channel?: V4ChannelId): RpcReq {
  if (!slotId) return rpcReq("device.op.clear");
  if (channel === undefined) return rpcReq("device.op.clear", { s: slotId });
  return rpcReq("device.op.clear", { s: slotId, c: channel });
}

/** Repeats `base` to cover `durationS` at 10 frames/second (100 ms per frame). */
export function tileFrames(base: readonly string[], durationS: number): string[] {
  if (base.length === 0) return [];
  const total = Math.max(1, Math.round(durationS * 10));
  const out: string[] = [];
  for (let i = 0; i < total; i++) out.push(base[i % base.length]!);
  return out;
}

/** Convenience: tiled wave send for a named built-in waveform. */
export function pulseOp(
  slotId: string,
  channel: V4ChannelId,
  frames: readonly string[],
  durationS: number,
): RpcReq {
  const tiled = tileFrames(frames, durationS);
  return sendPulse(slotId, channel, tiled, Math.round(durationS * 1000));
}

export function channelIndex(ch: "A" | "B" | "AB"): V4ChannelId[] {
  if (ch === "A") return [V4Channel.A];
  if (ch === "B") return [V4Channel.B];
  return [V4Channel.A, V4Channel.B];
}
