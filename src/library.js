import { reactive, shallowRef, computed } from "vue";
import { categoryTitles, published } from "./catalog.js";
export const library = reactive(
  Object.fromEntries(Object.entries(categoryTitles).map(([k, title]) => [k, { title, seeds: [] }])),
);
const catalog = shallowRef([]);
export const services = computed(() => catalog.value.filter((s) => s.group !== "管理入口"));
export const shortcuts = computed(() => catalog.value.filter((s) => s.home));
export const management = computed(() => catalog.value.filter((s) => s.group === "管理入口"));
export const apps = computed(() => services.value.filter((s) => s.group === "推荐应用"));
export const groups = computed(() =>
  [...new Set(services.value.map((s) => s.group))]
    .filter((name) => name !== "推荐应用")
    .map((name) => ({ name, items: services.value.filter((s) => s.group === name) })),
);
let version = 0;
export function applyLibrary(data) {
  if (data.version < version) return;
  const visible = published(data);
  version = data.version;
  for (const k in categoryTitles) library[k].seeds = visible[k];
  catalog.value = visible.services;
}
export async function loadLibrary() {
  try {
    const r = await fetch("/api/garden/library", { cache: "no-store" });
    if (r.ok) applyLibrary(await r.json());
  } catch {
    /* Do not re-expose hidden entries via bundled defaults. */
  }
}
