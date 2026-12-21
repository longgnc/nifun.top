export const defaultCrowd = Object.freeze({ enabled: true, shared: false, count: 10 });
export const maxCrowd = 16;
export const lifetime = 90 * 86400000;
export function validCrowd(p) {
  return (
    typeof p?.enabled === "boolean" &&
    typeof p.shared === "boolean" &&
    Number.isInteger(p.count) &&
    p.count >= 1 &&
    p.count <= maxCrowd
  );
}
export function population(prefs, publicCount) {
  return prefs.enabled ? Math.max(prefs.count, publicCount) : 0;
}
