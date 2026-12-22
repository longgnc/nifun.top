export const gameDefaults = Object.freeze({
  fullscreen: "page",
  lighting: "theme",
  cycleMinutes: 30,
  dayPercent: 60,
  stageCamera: true,
});

export function gameSettings(value) {
  const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  if (
    !value ||
    !["page", "screen"].includes(value.fullscreen) ||
    !["theme", "day", "night", "cycle"].includes(value.lighting) ||
    !integer(value.cycleMinutes, 2, 1440) ||
    !integer(value.dayPercent, 20, 80) ||
    typeof value.stageCamera !== "boolean"
  )
    return null;
  return Object.fromEntries(Object.keys(gameDefaults).map((k) => [k, value[k]]));
}

// Every client uses the same epoch. For a 24-hour cycle noon is 12:00 in China.
export function daylightAt(settings, seconds, lightTheme) {
  switch (settings.lighting) {
    case "day":
      return 1;
    case "night":
      return 0;
    case "cycle": {
      const phase = (seconds + 8 * 3600) / (60 * settings.cycleMinutes);
      const distance = Math.abs(phase - Math.floor(phase) - 0.5);
      const t = Math.min(1, Math.max(0, 0.5 + (settings.dayPercent / 200 - distance) / 0.12));
      return t * t * (3 - 2 * t);
    }
    default:
      return Number(lightTheme);
  }
}
