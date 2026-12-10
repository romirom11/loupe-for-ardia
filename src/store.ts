import { get, set } from "ardia/storage";
import { broadcast } from "ardia/extensions";
import { SETTINGS_KEY, normalize } from "./prompt";
import type { Settings } from "./prompt";

export async function loadSettings(): Promise<Settings> {
  try {
    return normalize(await get(SETTINGS_KEY));
  } catch {
    return normalize(null);
  }
}

export async function saveSettings(raw: unknown): Promise<Settings> {
  const next = normalize(raw);
  await set(SETTINGS_KEY, next);
  try {
    broadcast("loupe:settings", next);
  } catch {}
  return next;
}
