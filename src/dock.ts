import { registerDock, unregister } from "ardia/chrome";

let handle: number | null = null;
let opening = false;

export async function openSettings(): Promise<void> {
  if (handle !== null || opening) return;
  opening = true;
  try {
    handle = await registerDock({ id: "loupe.settings", title: "Loupe", edge: "right", view: "src/panel.tsx" });
  } catch {
    handle = null;
  } finally {
    opening = false;
  }
}

export async function closeSettings(): Promise<void> {
  if (handle === null) return;
  const current = handle;
  handle = null;
  await unregister(current).catch(() => {});
}

export async function toggleSettings(): Promise<void> {
  if (handle !== null) await closeSettings();
  else await openSettings();
}
