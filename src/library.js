import { reactive } from "vue";
import defaults from "@/assets/publicCollections";
export const library = reactive(structuredClone(defaults));
export function applyLibrary(data) {
  for (const kind of Object.keys(defaults)) library[kind].seeds = data[kind];
}
export async function loadLibrary() {
  try {
    const response = await fetch("/api/garden/library", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    if (Object.keys(defaults).every((k) => Array.isArray(data[k]))) applyLibrary(data);
  } catch {
    /* 离线时使用站点内置的公开收藏。 */
  }
}
