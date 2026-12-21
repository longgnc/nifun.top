// The frame clock includes GPU back-pressure. A slow resize or one long frame
// should not toggle quality, and recovering a step requires sustained headroom.
const scales = [1, 0.88, 0.76, 0.65, 0.55, 0.46, 0.38, 0.31];
export function resolution(software = false) {
  let step = 0,
    total = 0,
    n = 0,
    good = 0,
    settle = 0,
    mode;
  return function sample(seconds, automatic) {
    if (mode !== automatic) {
      mode = automatic;
      step = software && automatic ? 7 : 0;
      total = n = good = 0;
      settle = 0.32;
    }
    if (!automatic) return 1;
    if (seconds <= 0 || seconds > 1) return scales[step];
    if (settle > 0) {
      settle -= seconds;
      return scales[step];
    }
    // A tab switch or a one-off shader compile should not lower quality.
    total += Math.min(seconds, 0.08);
    n++;
    if (total < 0.72 || n < 3) return scales[step];
    const avg = total / n;
    total = n = 0;
    good = avg < 1 / 56 ? good + 1 : 0;
    const prev = step;
    if (avg > 1 / 47) step = Math.min(scales.length - 1, step + (avg > 1 / 24 ? 2 : 1));
    else if (good >= 7 && step > 0) step--;
    if (prev !== step) {
      good = 0;
      settle = 0.65;
    }
    return scales[step];
  };
}
export const qualityModes = { auto: "自动", low: "720p", hd: "1080p", qhd: "2K", uhd: "4K" };
export function renderSize(w, h, dpr, quality, scale) {
  const longest = Math.max(w, h);
  const manual = { low: 1280, hd: 1920, qhd: 2560, uhd: 3840 }[quality];
  const ratio = manual
    ? Math.min(manual / longest, Math.sqrt((manual * manual * 9) / (16 * w * h)))
    : Math.min(dpr, 3840 / longest, Math.sqrt(8294400 / (w * h))) * scale;
  return { width: Math.max(1, Math.round(w * ratio)), height: Math.max(1, Math.round(h * ratio)) };
}
