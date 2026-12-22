import { festivalMusic } from "./festivalMusic.js";
import { bridge, river, breadth, road } from "./atlas.js";
import { seam, stream } from "./pass.js";

const { abs, cos, sin, hypot, random } = Math;
const unit = (x) => Math.max(0, Math.min(1, x));
const falls = [
  [-50, -186, -14, 42],
  [-51, -224, 41, 80],
  ...Array.from({ length: 9 }, (_, i) => {
    const d = 365 + 18 * i;
    return [stream(d) + (i % 2 ? 15.5 : -15.5), -seam - d, 20, 62];
  }),
];

// Calculate falloff at the character, with stereo bearings relative to the camera.
// Zooming the camera should not change the perceived speed or distance to water.
export function soundField({ pos: { x, y, z }, yaw, phase, speed, climb, ground }) {
  const d = -z - seam,
    altitude = y - ground;
  const canopy = unit((d - 190) / 55) * unit((365 - d) / 42) * unit(1 - abs(x - stream(d)) / 48);
  const air = phase * unit((speed + 0.32 * Math.max(0, -climb)) / 38);
  const near = unit(1 - Math.max(0, altitude - 3) / 52);
  const creek =
    d < 0 ? unit(1 - hypot(Math.max(0, abs(x - river(z)) - breadth(z)), y + 14) / 27) : 0;
  const pool = unit(1 - hypot(x, y, z - 8) / 23);
  let water = Math.max(0.32 * pool, 0.46 * creek),
    pan = 0;
  for (const [u, v, lo, hi] of falls) {
    const dx = u - x,
      dz = v - z;
    const dist = hypot(dx, dz, Math.max(0, lo - y, y - hi));
    const gain = 1 / (1 + (dist / 28) ** 2);
    if (gain > water) {
      water = gain;
      pan = (0.82 * (dx * cos(yaw) - dz * sin(yaw))) / Math.max(6, dist);
    }
  }
  const stone = bridge(x, z) || (d < 0 && road(x, z) < 2.8);
  return { air, near, water, pan, canopy, stone };
}

// Built on a user gesture. A single stereo noise buffer supplies all wind,
// foliage, foam and movement layers. No samples or per-frame PCM processing.
export function soundscape(ctx) {
  const master = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor();
  master.gain.value = 0;
  limiter.threshold.value = -12;
  limiter.ratio.value = 5;
  master.connect(limiter).connect(ctx.destination);
  const noise = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 3.73), ctx.sampleRate);
  for (let k = 0; k < 2; k++) {
    const a = noise.getChannelData(k);
    for (let i = 0; i < a.length; i++) a[i] = random() * 2 - 1;
  }
  const echo = ctx.createDelay(0.5),
    reflection = ctx.createGain();
  echo.delayTime.value = 0.197;
  reflection.gain.value = 0.14;
  echo.connect(reflection).connect(master);
  function filtered(f, q, loop) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    src.buffer = noise;
    src.loop = loop;
    filter.type = "bandpass";
    filter.frequency.value = f;
    filter.Q.value = q;
    src.connect(filter);
    return { src, filter };
  }
  function bed(f, q) {
    const { src, filter } = filtered(f, q, true);
    const amp = ctx.createGain(),
      balance = ctx.createStereoPanner();
    amp.gain.value = 0;
    filter.connect(amp).connect(balance).connect(master);
    src.start(0, random() * noise.duration);
    return (t, value, freq, pan = 0) => {
      amp.gain.setTargetAtTime(value, t, 0.18);
      filter.frequency.setTargetAtTime(freq, t, 0.17);
      balance.pan.setTargetAtTime(pan, t, 0.13);
    };
  }
  const wind = bed(190, 0.8),
    rush = bed(420, 0.77),
    foam = bed(1600, 0.68),
    leaves = bed(2700, 0.91),
    bass = bed(80, 1.1);
  function pulse(t, f, end, gain, duration, attack, pan = 0, tone = false) {
    const amp = ctx.createGain(),
      balance = ctx.createStereoPanner();
    const { src, filter } = tone ? { src: ctx.createOscillator() } : filtered(f, 1.1, false);
    const pitch = (filter || src).frequency;
    pitch.setValueAtTime(f, t);
    pitch.exponentialRampToValueAtTime(end, t + duration * 0.78);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + attack);
    amp.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    balance.pan.value = pan;
    (filter || src).connect(amp).connect(balance).connect(master);
    if (tone) balance.connect(echo);
    if (tone) src.start(t);
    else src.start(t, random() * (noise.duration - duration));
    src.stop(t + duration + 0.03);
  }
  function bell(t, f, gain, pan) {
    for (const [k, a] of [
      [1, 1],
      [2.01, 0.38],
      [2.72, 0.13],
      [4.16, 0.07],
    ])
      pulse(t, f * k, f * k * 0.996, gain * a, 2.7 / Math.sqrt(k), 0.015, pan, true);
  }
  let prev,
    next = 0,
    bird = 0,
    chime = 0,
    active = false,
    timer;
  function reset() {
    prev = null;
    next = 0;
    bird = ctx.currentTime + 1.2;
    chime = ctx.currentTime + 5 + random() * 4;
  }
  const engines = [bed(310, 0.54), bed(670, 1.17)];
  const music = festivalMusic(ctx, master);
  function update(frame, day) {
    music(active ? frame.music : null);
    if (!active || !frame.acoustics || ctx.state !== "running") return;
    const t = ctx.currentTime,
      a = frame.acoustics;
    const { stride, jumping, phase, mount, wing, bank, speed } = a;
    const dragon = mount === "mystic" || mount === "cloud";
    const mix = frame.music?.volume > 0.25 ? 0.38 : 1;
    for (const cue of frame.flight?.cues ?? []) {
      const level = mix * cue.level;
      if (level < 0.018) continue;
      if (cue.kind === "beam" || cue.kind === "shot") {
        const sustain = cue.kind === "beam";
        pulse(
          t,
          sustain ? 1260 : 2230,
          114,
          level * 0.135,
          sustain ? 0.47 : 0.18,
          0.009,
          cue.pan,
          true,
        );
        pulse(t, 3000, 360, 0.68 * level, 0.19, 0.007, cue.pan);
        pulse(t + 0.02, 830, 73, 0.095 * level, 0.33, 0.005, cue.pan, true);
      } else {
        pulse(t, 340, 54, level * 0.95, 0.45, 0.008, cue.pan);
        pulse(t, 2600, 490, level * 0.52, 0.23, 0.003, cue.pan);
        if (cue.kind === "building") bell(t, 550, level * 0.026, cue.pan);
      }
    }
    if (t >= next) {
      engines.forEach((engine, i) => {
        const jet = frame.flight?.jets[i];
        engine(
          t,
          jet ? jet.level * mix * 0.46 : 0,
          (i ? 710 : 315) * (jet?.pitch ?? 1),
          jet?.pan ?? 0,
        );
      });
      next = t + 0.045;
      const { air, water, canopy, near, pan } = soundField(a);
      const breeze = 1 + 0.21 * sin(t * 0.71) + 0.12 * sin(t * 1.81 + 0.36 * sin(t));
      wind(
        t,
        (0.087 + 0.47 * air + 0.09 * (1 - near)) * breeze,
        170 + 330 * air + 55 * sin(t * 1.2),
        bank,
      );
      bass(t, 0.39 * air + 0.15 * water + 0.09 * phase, 79 + air * 46);
      rush(t, 0.14 * air + 0.12 * water, 420 + 740 * air + 0.37 * speed * speed, -bank);
      foam(t, water * (0.17 + 0.016 * sin(t * 2)), 2040 + 230 * sin(t * 0.62), pan);
      leaves(
        t,
        (0.013 + 0.059 * canopy) * near * breeze,
        3110 + 900 * sin(t * 0.8),
        0.46 * sin(t * 0.67),
      );
      if (t > bird) {
        bird = t + 4 + random() * 8;
        const bearing = random() * 1.6 - 0.8,
          vol = 0.022 * near * (1 - 0.7 * water) * (1 - air);
        const f = day ? 1610 + random() * 920 : 4150 + random() * 200;
        if (vol > 0.002)
          for (let i = 0; i < (day ? 3 : 5); i++) {
            pulse(
              t + i * (day ? 0.173 : 0.084),
              f * (day && i === 1 ? 1.24 : 1),
              f * (day ? (i === 2 ? 0.82 : 1.53) : 1.026),
              vol * (day ? 1 : 0.26),
              day ? 0.235 : 0.074,
              day ? 0.038 : 0.015,
              bearing,
              true,
            );
          }
      }
      if (t > chime) {
        chime = t + 11 + random() * 12;
        const { x, y, z } = a.pos;
        const temple = Math.min(hypot(x - 176, y - 73, z + 238), hypot(x + 87, y, z + 174));
        if (temple < 60) bell(t, 218, 0.036 * (1 - temple / 60), -0.24);
        else if (phase && !dragon) bell(t, 880, 0.008, 0.3);
        else if (hypot(x, y, z) < 30) bell(t, 1318.5, 0.012, 0.5);
      }
    }
    if (prev) {
      if (
        (stride >= 0 && prev.stride !== stride && speed > 0.22) ||
        (prev.jumping && !jumping && !phase) ||
        (!phase && prev.phase > 0)
      ) {
        const { stone } = soundField(a);
        const side = stride === 1 ? 0.13 : -0.13;
        const strength = (stride < 0 ? 1.45 : speed > 2.6 ? 1.2 : 1) * (0.87 + 0.25 * random());
        pulse(t, stone ? 390 : 220, 90, 0.53 * strength, 0.185, 0.006, side);
        pulse(
          t + 0.018,
          stone ? 2280 : 3200,
          stone ? 1150 : 950,
          (stone ? 0.124 : 0.073) * strength,
          stone ? 0.084 : 0.24,
          0.009,
          side,
        );
      }
      if (jumping && !prev.jumping) pulse(t, 280, 1250, 0.17, 0.38, 0.052);
      if (frame.state !== prev.state && (frame.state === "launch" || frame.state === "land")) {
        const rise = frame.state === "launch";
        pulse(t, rise ? 170 : 1460, rise ? 2200 : 110, 0.31, 0.9, 0.22);
        if (dragon) {
          pulse(t + 0.13, 145, 62, 0.082, 1.36, 0.16, 0, true);
          pulse(t + 0.1, 250, 79, 0.65, 1.42, 0.23);
        } else {
          const pitch = { riko: 784, keqing: 659.25, cord: 587.33 }[mount] || 659;
          bell(t + 0.09, rise ? pitch : pitch * 1.5, 0.048, -0.23);
          bell(t + 0.26, rise ? pitch * 1.5 : pitch, 0.031, 0.23);
        }
      }
      if (wing >= 0.27 && prev.wing < 0.27 && prev.wing >= 0) {
        pulse(t, 315, 62, 0.82, 0.85, 0.18);
        pulse(t + 0.12, 1700, 170, 0.195, 0.74, 0.12, 0.12);
      }
    }
    prev = { stride, jumping, wing, phase, state: frame.state };
  }
  function volume(value) {
    clearTimeout(timer);
    if (value > 0 && !active) {
      reset();
      ctx.resume().catch(() => {});
    }
    active = value > 0;
    master.gain.setTargetAtTime(value, ctx.currentTime, active ? 0.105 : 0.027);
    if (!active) music(null);
    if (!active) timer = setTimeout(() => ctx.suspend().catch(() => {}), 180);
  }
  return {
    update,
    volume,
    dispose() {
      active = false;
      clearTimeout(timer);
      ctx.close().catch(() => {});
    },
  };
}
