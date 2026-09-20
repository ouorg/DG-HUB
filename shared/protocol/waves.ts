import wavesJson from "./waves.json";

export interface Wave {
  id: string;
  name: string;
  en: string;
  category: string;
  frames: string[];
}

/**
 * The 24 official Coyote waveforms — single source of truth for both the browser
 * console and the Worker MCP tools. Ids are stable and wire-safe (they are the
 * only identifier the `play_wave` MCP tool accepts).
 */
export const BUILTIN_WAVES: readonly Wave[] = wavesJson.waves;

export const WAVE_BY_ID: ReadonlyMap<string, Wave> = new Map(BUILTIN_WAVES.map((w) => [w.id, w]));

export const WAVE_IDS: readonly string[] = BUILTIN_WAVES.map((w) => w.id);
