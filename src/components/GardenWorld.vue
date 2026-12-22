<script setup>
import { track as metric } from "../metrics.js";
import { game, gameReady } from "../library.js";
import { daylightAt } from "../gameSettings.js";
import GardenLobby from "./GardenLobby.vue";
import { program } from "../world/festival.js";
import { movesFor, boundAction } from "../world/moves.js";
import { computed } from "vue";
import { soundscape } from "../world/soundscape.js";
import { fixedMount, mountTitle } from "../world/roster.js";
import { names, dragons, isRider } from "../world/companions.js";
import { qualityModes } from "../world/resolution.js";
import { stops } from "../world/stops.js";
import { watch, ref, onMounted, onBeforeUnmount, nextTick } from "vue";
import { gardenContext } from "../world/context";
import dayPreview from "../assets/garden/preview-day.mp4";
import nightPreview from "../assets/garden/preview-night.mp4";
const preview = ref(false),
  loading = ref(false),
  visible = ref(true);
let context;
const props = defineProps({ light: Boolean, motion: Boolean });
const anchor = ref(),
  canvas = ref(),
  panel = ref(),
  ready = ref(false),
  failed = ref(false);
const expanded = ref(false),
  lifted = ref(false),
  mode = ref("walk"),
  note = ref(""),
  altitude = ref(0),
  pixels = ref(""),
  quality = ref("auto");
const soundKey = "nifun-garden-volume",
  volume = ref("0.46");
const levels = { 0: "静音", 0.21: "轻柔", 0.46: "适中", 0.8: "响亮" };
const dance = ref(null);
function festivalAction(change = false) {
  if (switching.value) return;
  if (change) world.controls.festival.change();
  else world.controls.join();
  focusPanel();
}
let sound;
function enableAudio() {
  if (!sound && Number(volume.value) > 0) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      let ctx;
      try {
        ctx = new Audio();
        sound = soundscape(ctx);
      } catch {
        ctx?.close().catch(() => {});
        volume.value = "0";
      }
    } else volume.value = "0";
  }
}
function syncAudio() {
  sound?.volume(expanded.value && !document.hidden ? Number(volume.value) : 0);
}
function setVolume(e) {
  volume.value = e.target.value;
  try {
    localStorage.setItem(soundKey, volume.value);
  } catch {
    /* Session only */
  }
  enableAudio();
  syncAudio();
  panel.value?.focus({ preventScroll: true });
}
const qualityKey = "nifun-garden-quality";
try {
  const level = localStorage.getItem(soundKey);
  if (Object.hasOwn(levels, level)) volume.value = level;
  const saved = localStorage.getItem(qualityKey);
  if (Object.hasOwn(qualityModes, saved)) quality.value = saved;
} catch {
  /* Storage may be disabled. */
}
function changeQuality(event) {
  quality.value = event.target.value;
  try {
    localStorage.setItem(qualityKey, quality.value);
  } catch {
    /* Keep the in-memory selection. */
  }
  panel.value.focus({ preventScroll: true });
}
const rider = ref("riko"),
  switching = ref(false),
  switchError = ref("");
const gestures = computed(() => movesFor(rider.value));
const returning = ref(false),
  percent = ref(0),
  targetName = ref("庭院"),
  videoPending = ref(true);
const track = (ratio) => {
  percent.value = Math.max(percent.value, Math.round(100 * ratio));
};
function selecting(name) {
  world.controls.manual();
  switching.value = true;
  percent.value = 0;
  targetName.value = name;
  switchError.value = "";
}
function direct() {
  if (touring.value) world.controls.manual();
  else world.controls.tour();
  panel.value.focus({ preventScroll: true });
}
function videoProgress(e) {
  const video = e.target;
  if (!loading.value && video.buffered.length && video.duration)
    track(video.buffered.end(0) / video.duration);
}
const beast = ref("mystic"),
  touring = ref(false);
const list = Object.keys(names);
async function choose(e) {
  const id = e.target.value;
  e.target.value = rider.value;
  await changeRider(id);
}
async function swap(e) {
  if (switching.value) return;
  const id = e.target.value;
  e.target.value = beast.value;
  selecting(dragons[id]);
  try {
    await world.switchDragon(id, track);
    beast.value = id;
  } catch {
    switchError.value = "坐骑加载失败，请重试";
  } finally {
    switching.value = false;
    panel.value?.focus({ preventScroll: true });
  }
}
async function changeRider(choice) {
  if (switching.value) return;
  const id = choice || list[(list.indexOf(rider.value) + 1) % list.length];
  selecting(names[id]);
  panel.value.focus({ preventScroll: true });
  try {
    await world.switchRider(id, track);
    rider.value = id;
  } catch {
    switchError.value = "角色加载失败，请重试";
  } finally {
    switching.value = false;
  }
}
function visit(e) {
  if (e.target.value === "tour") world.controls.tour();
  else world.controls.visit(Number(e.target.value));
  e.target.value = "";
  panel.value.focus({ preventScroll: true });
}
function act(e) {
  world.controls.perform(e.target.value);
  e.target.value = "";
  panel.value.focus({ preventScroll: true });
}
const dragonModes = { walk: "乘龙", launch: "跃上龙背", sword: "降落", land: "落地中" };
const mountLabel = computed(() => {
  const kind = fixedMount[rider.value];
  if (!kind) return (isRider(rider.value) ? dragonModes : modes)[mode.value];
  return {
    walk: "乘" + mountTitle[kind],
    launch: "召唤中",
    sword: kind === "nimbus" ? "落地收云" : "下坐骑",
    land: "落地中",
  }[mode.value];
});
const modes = { walk: "御剑", launch: "踏剑中", sword: "落地收剑", land: "收剑中" };
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const keys = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "KeyE",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
];
const lobby = ref();
const fine = matchMedia("(pointer:fine)");
const cursorUnlocked = ref(false),
  desktop = ref(fine.matches),
  locked = ref(false);
const concealed = computed(
  () => expanded.value && desktop.value && !cursorUnlocked.value && !lobby.value?.panelOpen(),
);
let ignoreUntil = 0;
function unlock() {
  if (canvas.value && document.pointerLockElement === canvas.value) document.exitPointerLock();
}
function capture() {
  if (!concealed.value || document.pointerLockElement || !document.hasFocus() || disposed) return;
  try {
    canvas.value?.requestPointerLock?.()?.catch(() => {});
  } catch {
    /* Drag fallback. */
  }
}
watch(
  concealed,
  (active) => {
    drag = null;
    if (active) {
      focusPanel();
      capture();
    } else unlock();
  },
  { flush: "post" },
);
function lockChanged() {
  locked.value = !!canvas.value && document.pointerLockElement === canvas.value;
  drag = null;
  if (locked.value && !concealed.value) unlock();
  ignoreUntil = performance.now() + 180;
}
function aim(e) {
  if (
    !concealed.value ||
    document.pointerLockElement !== canvas.value ||
    performance.now() < ignoreUntil
  )
    return;
  if (Math.abs(e.movementX) + Math.abs(e.movementY) > (touring.value ? 2 : 0))
    world?.controls.look(e.movementX, e.movementY);
}
function focusPanel() {
  panel.value?.focus({ preventScroll: true });
}
let world,
  observer,
  frame,
  disposed = false,
  last = 0,
  progress = 0,
  drag,
  rect,
  dirty = true,
  owned = false;
const signalController = new AbortController();
function listen(node, type, fn) {
  node.addEventListener(type, fn, { signal: signalController.signal });
}
function card(e) {
  if (!world || lifted.value || !props.motion || reduced.matches) return;
  const b = anchor.value.getBoundingClientRect();
  world.target.set(
    ((e.clientX - b.left) / b.width) * 2 - 1,
    ((e.clientY - b.top) / b.height) * 2 - 1,
  );
}
function switchRide() {
  world.controls.toggle();
  panel.value.focus({ preventScroll: true });
}
const knob = ref();
let joystick;
function steer(e) {
  if (joystick !== e.pointerId) return;
  const box = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - box.left - box.width / 2,
    y = e.clientY - box.top - box.height / 2;
  const distance = Math.hypot(x, y),
    r = box.width * 0.34;
  const gain = Math.min(1, Math.max(0, (distance / r - 0.1) / 0.9)) / Math.max(1, distance);
  knob.value.style.transform = "translate(" + x * gain * r + "px," + y * gain * r + "px)";
  world.controls.stick(x * gain, -y * gain);
}
function grab(e) {
  if (joystick != null) return;
  joystick = e.pointerId;
  e.currentTarget.setPointerCapture(joystick);
  steer(e);
}
function drop(e) {
  if (e && e.pointerId != null && e.pointerId !== joystick) return;
  joystick = null;
  if (knob.value) knob.value.style.transform = "";
  world?.controls.stick(0, 0);
}
function release() {
  drop();
  drag = null;
  world?.controls.clear();
}
function enter() {
  if (lifted.value || !ready.value) return;
  rect = anchor.value.getBoundingClientRect();
  world.controls.spawn(0);
  lifted.value = expanded.value = true;
  syncAudio();
  world.target.set(0, 0);
  mode.value = "walk";
  last = performance.now();
  nextTick(() => {
    position(0);
    focusPanel();
  });
}
let settings = game.value;
let entering = false;
async function requestDisplay() {
  const root = document.documentElement;
  if (settings.fullscreen !== "screen" || document.fullscreenElement || !root.requestFullscreen)
    return;
  try {
    await root.requestFullscreen();
    owned = document.fullscreenElement === root;
    if (disposed || (!entering && !expanded.value)) leaveFullscreen();
  } catch {
    // The same panel fills the viewport when native fullscreen is unavailable.
  }
}
function leaveFullscreen() {
  if (owned && document.fullscreenElement === document.documentElement)
    document.exitFullscreen().catch(() => {});
  owned = false;
}
function exit() {
  if (!expanded.value) return;
  release();
  unlock();
  expanded.value = false;
  cursorUnlocked.value = false;
  syncAudio();
  leaveFullscreen();
}
function position(p) {
  const style = panel.value.style,
    q = 1 - p;
  style.left = rect.left * q + "px";
  style.top = rect.top * q + "px";
  style.width = rect.width * q + window.innerWidth * p + "px";
  style.height = rect.height * q + window.innerHeight * p + "px";
  style.borderRadius = 16 * q + "px";
}
function tick(now) {
  frame = requestAnimationFrame(tick);
  if (document.hidden || !world || ((!visible.value || preview.value) && !lifted.value)) return;
  const motion = props.motion && !reduced.matches;
  if (!lifted.value && !dirty && (!motion || now - last < 31)) return;
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.1, elapsed);
  last = now;
  dirty = false;
  if (lifted.value && (!expanded.value || progress < 1)) {
    progress = Math.min(
      1,
      Math.max(0, progress + (expanded.value ? 1 : -1) * (motion ? Math.min(elapsed, 0.5) * 2 : 1)),
    );
    if (!expanded.value) rect = anchor.value.getBoundingClientRect();
    position(progress * progress * (3 - 2 * progress));
    if (!expanded.value && progress === 0) {
      lifted.value = false;
      panel.value.removeAttribute("style");
      nextTick(() => anchor.value?.querySelector("button")?.focus({ preventScroll: true }));
    }
  }
  if (preview.value && !lifted.value) return;
  const amount = progress * progress * (3 - 2 * progress);
  const residents = lobby.value?.residents();
  const seconds = (residents ? now + residents.offset : Date.now()) / 1000;
  const theme = Number(props.light);
  const light = amount
    ? theme + (daylightAt(settings, seconds, props.light) - theme) * amount
    : theme;
  const status = world.draw({
    dt,
    elapsed,
    amount,
    motion,
    expanded: expanded.value,
    light,
    stageCamera: settings.stageCamera,
    quality: quality.value,
    switching: switching.value,
    mapOpen: lobby.value?.mapOpen(),
    peers: lobby.value?.peers(),
    residents,
  });
  if (expanded.value) lobby.value?.tick(status, rider.value, beast.value, now);
  if (expanded.value) sound?.update(status, light >= 0.5);
  dance.value = status.dance;
  pixels.value = status.resolution;
  mode.value = status.state;
  touring.value = status.touring;
  returning.value = status.returning;
  note.value = status.note;
  altitude.value = status.altitude.toFixed(1);
  ready.value = true;
}
function key(e) {
  if (!expanded.value) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Tab" && desktop.value && !lobby.value?.panelOpen()) {
    e.preventDefault();
    if (!e.repeat) cursorUnlocked.value = !cursorUnlocked.value;
    return;
  }
  if (e.target.tagName === "SELECT" && e.code !== "KeyM") return;
  if (lobby.value?.key(e)) return;
  if (dance.value && (e.code === "KeyH" || (dance.value.joined && e.code === "KeyB"))) {
    e.preventDefault();
    if (!e.repeat) festivalAction(e.code === "KeyB");
    return;
  }
  if (e.key === "Escape" && touring.value) {
    e.preventDefault();
    world.controls.manual();
    return;
  }
  if (e.key === "Escape") {
    exit();
    return;
  }
  if (e.key === "Tab") {
    const list = Array.from(panel.value.querySelectorAll("button,select")).filter(
      (n) => n.offsetWidth,
    );
    if (e.shiftKey && [panel.value, list[0]].includes(document.activeElement)) {
      list.at(-1)?.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === list.at(-1)) {
      list[0]?.focus();
      e.preventDefault();
    }
  }
  if (e.code === "Space" && e.target.tagName === "BUTTON" && e.target.matches(":focus-visible"))
    return;
  if (
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.repeat &&
    mode.value === "walk" &&
    !switching.value
  ) {
    const clip = boundAction(gestures.value, e.code);
    if (clip) {
      e.preventDefault();
      metric("home", "gesture");
      world.controls.perform(clip);
      return;
    }
  }
  if (e.code === "KeyC" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
    metric("home", "role:" + list[(list.indexOf(rider.value) + 1) % list.length]);
    changeRider();
  }
  if (keys.includes(e.code)) {
    e.preventDefault();
    world.controls.key(e.code, true);
  }
  if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey) {
    metric("home", "mount");
    switchRide();
  }
}
function move(e) {
  if (drag?.id !== e.pointerId) return;
  world.controls.look(e.clientX - drag.x, e.clientY - drag.y);
  drag.x = e.clientX;
  drag.y = e.clientY;
}
function start(e) {
  if (!expanded.value || drag || lobby.value?.panelOpen() || cursorUnlocked.value) return;
  if (e.pointerType === "mouse" && concealed.value) {
    if (document.pointerLockElement === canvas.value) {
      world.controls.manual();
      return;
    }
    capture();
  }
  panel.value.focus({ preventScroll: true });
  world.controls.manual();
  canvas.value.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
}
function press(e, k) {
  e.currentTarget.setPointerCapture(e.pointerId);
  world.controls.key(k, true);
}
function fail(e) {
  if (disposed) return;
  console.warn("庭院渲染未就绪", e);
  failed.value = true;
  exit();
  lifted.value = ready.value = false;
  cancelAnimationFrame(frame);
}
onMounted(async () => {
  const host = anchor.value;
  const area = host.parentElement;
  observer = new IntersectionObserver(([entry]) => {
    visible.value = entry.isIntersecting;
    dirty = true;
  });
  observer.observe(area);
  listen(canvas.value, "wheel", (e) => {
    if (expanded.value) {
      e.preventDefault();
      world.controls.zoom(e.deltaY);
    }
  });
  listen(area, "pointermove", card);
  listen(area, "pointerleave", () => world?.target.set(0, 0));
  listen(document, "fullscreenchange", () => {
    if (!document.fullscreenElement && owned) {
      owned = false;
      entering = false;
      exit();
    }
  });
  listen(window, "keydown", key);
  listen(window, "keyup", (e) => {
    world?.controls.key(e.code, false);
  });
  listen(fine, "change", () => {
    desktop.value = fine.matches;
    cursorUnlocked.value = false;
  });
  listen(document, "pointerlockchange", lockChanged);
  listen(document, "mousemove", aim);
  listen(window, "blur", () => {
    unlock();
    release();
  });
  listen(document, "visibilitychange", syncAudio);
  listen(window, "resize", () => {
    dirty = true;
    if (lifted.value && progress === 1) position(1);
  });
  listen(canvas.value, "webglcontextlost", fail);
  context = gardenContext(canvas.value);
  if (context.soft) {
    preview.value = ready.value = true;
    failed.value = !context.gl;
    return;
  }
  await prepare();
});
async function prepare() {
  loading.value = true;
  percent.value = 0;
  targetName.value = "庭院";
  try {
    const { createWorld } = await import("../world/index");
    if (disposed) return;
    world = await createWorld(canvas.value, context, track, signalController.signal);
    if (disposed) {
      world.dispose();
      return;
    }
    rider.value = world.initial;
    beast.value = world.dragon;
    tick(performance.now());
  } catch (e) {
    fail(e);
  } finally {
    loading.value = false;
  }
}
async function openGarden() {
  if (loading.value || lifted.value || entering) return;
  entering = true;
  settings = game.value;
  // The user gesture expires during the first WebGL load on slower devices.
  requestDisplay();
  enableAudio();
  if (!world) await prepare();
  if (entering && !disposed && world && !failed.value) enter();
  else {
    leaveFullscreen();
    if (!disposed) syncAudio();
  }
  entering = false;
}
watch(
  () => [props.light, props.motion],
  () => {
    dirty = true;
  },
);
onBeforeUnmount(() => {
  disposed = true;
  entering = false;
  exit();
  leaveFullscreen();
  signalController.abort();
  observer?.disconnect();
  cancelAnimationFrame(frame);
  sound?.dispose();
  world?.dispose();
});
</script>
<template>
  <div class="roam-anchor" ref="anchor">
    <div
      v-if="
        !lifted &&
        !failed &&
        (loading || (preview && visible && motion && !reduced.matches && videoPending))
      "
      class="garden-progress"
      role="progressbar"
      aria-label="庭院加载进度"
      :aria-valuenow="percent"
    >
      <span :style="{ width: percent + '%' }"></span>
    </div>
    <Teleport to="body" :disabled="!lifted">
      <div
        ref="panel"
        class="roam-window"
        :class="{ expanded: lifted, ready, night: !light, concealed }"
        tabindex="-1"
        :role="lifted ? 'dialog' : undefined"
        :aria-modal="lifted || undefined"
        aria-label="庭院漫游"
      >
        <video
          v-if="preview && !lifted && visible && motion && !reduced.matches"
          :src="light ? dayPreview : nightPreview"
          @progress="videoProgress"
          @loadeddata="videoPending = false"
          @error="videoPending = false"
          autoplay
          muted
          playsinline
          loop
          aria-hidden="true"
        ></video>
        <canvas
          v-show="!preview || lifted"
          ref="canvas"
          @pointerdown="start"
          @pointermove="move"
          @lostpointercapture="drag?.id === $event.pointerId && (drag = null)"
        />
        <button
          v-if="!lifted && !failed"
          type="button"
          class="into-valley"
          :disabled="!ready || loading || !gameReady"
          aria-label="进入庭院漫游"
          title="进入庭院漫游"
          @click="openGarden"
        >
          <span v-if="preview" class="fallback-tip">{{
            loading ? "正在加载庭院 " + percent + "%" : "软件渲染 · 建议开启浏览器图形加速"
          }}</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            width="20"
            aria-hidden="true"
          >
            <path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5" />
          </svg>
        </button>
        <template v-if="expanded">
          <GardenLobby
            ref="lobby"
            @release="release"
            @focus="focusPanel"
            @spawn="world.controls.spawn($event)"
          />
          <div class="valley-bar">
            <nav aria-label="漫游模式">
              <button :disabled="mode === 'launch' || mode === 'land'" @click="switchRide">
                F · {{ mountLabel }}
              </button>
              <select
                class="change-rider"
                aria-label="角色"
                title="C · 切换角色"
                :disabled="switching"
                :value="rider"
                @change="choose"
              >
                <option v-for="(label, k) in names" :key="k" :value="k">{{ label }}</option>
              </select>
              <select
                v-if="isRider(rider)"
                aria-label="坐骑"
                :disabled="switching"
                :value="beast"
                @change="swap"
              >
                <option v-for="(label, k) in dragons" :key="k" :value="k">{{ label }}</option>
              </select>
              <select v-if="mode === 'walk'" aria-label="角色动作" @change="act">
                <option value="" disabled selected>动作</option>
                <optgroup label="舞蹈">
                  <option
                    v-for="song in program.slice().reverse()"
                    :key="song.id"
                    :value="song.clip"
                  >
                    {{ song.title }}
                  </option>
                </optgroup>
                <optgroup v-for="(rows, label) in gestures" :key="label" :label="label">
                  <option v-for="[code, name, key] in rows" :key="code" :value="code">
                    {{ name }}{{ key ? " · " + key : "" }}
                  </option>
                </optgroup>
              </select>
              <button
                v-if="isRider(rider)"
                class="director"
                title="沿参考路线飞行并返航 · 移动或拖动退出"
                :disabled="switching || mode === 'launch' || mode === 'land'"
                :aria-pressed="touring"
                @click="direct"
              >
                {{ touring ? "退出导演" : "导演模式" }}
              </button>
              <span v-if="mode === 'sword'" class="height">{{ altitude }} m</span>
            </nav>
            <div v-if="note || switchError || switching || touring" class="ride-note" role="status">
              <template v-if="switching"
                >{{ targetName }} · {{ percent }}%
                <span
                  role="progressbar"
                  class="garden-progress"
                  aria-label="切换加载进度"
                  :aria-valuenow="percent"
                  ><span :style="{ width: percent + '%' }"></span
                ></span>
              </template>
              <template v-else>{{
                switchError ||
                (touring ? (returning ? "返航中 · 移动接管" : "导演模式 · 移动接管") : note)
              }}</template>
            </div>
            <nav aria-label="漫游控制">
              <select aria-label="游览地点" class="visit-spot" @change="visit">
                <option value="" disabled selected>游览</option>
                <option value="tour">循风巡游 · 含返航</option>
                <option v-for="(spot, i) in stops" :value="i" :key="spot[0]">{{ spot[0] }}</option>
              </select>
              <label class="garden-audio" :title="'漫游音效 · ' + levels[volume]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                  stroke-linejoin="round"
                  stroke-linecap="round"
                >
                  <path d="M3 9h4l5-4v14l-5-4H3Z" />
                  <path v-if="volume === '0'" d="m16 10 5 5m0-5-5 5" />
                  <path v-else d="M16 8q4 4 0 8m3-11q6 7 0 14" />
                </svg>
                <select aria-label="漫游音效" :value="volume" @change="setVolume">
                  <option v-for="(name, k) in levels" :key="k" :value="k">{{ name }}</option>
                </select></label
              >
              <label class="render-mode" :title="'画质 · 当前渲染 ' + pixels">
                <span>画质</span>
                <select aria-label="画质" :value="quality" @change="changeQuality">
                  <option disabled value="">当前 {{ pixels }}</option>
                  <option v-for="(name, k) in qualityModes" :key="k" :value="k">{{ name }}</option>
                </select>
                <small>{{ pixels }}</small>
              </label>
              <button
                @click="
                  world.controls.home();
                  panel.focus();
                "
              >
                归位
              </button>
              <button @click="exit">退出</button>
            </nav>
          </div>
          <div v-if="dance?.show" class="dance-show">✦ SHOWTIME ✦</div>
          <div class="dance-hud" v-if="dance">
            <div>
              <strong>{{
                dance.solo
                  ? "独舞"
                  : dance.rest
                    ? "休息 · " + dance.rest + " 秒"
                    : "舞道大会 · " + dance.team + "队"
              }}</strong
              ><span>{{ dance.title }}{{ dance.custom ? " · 编配伴奏" : "" }}</span>
            </div>
            <select v-if="!dance.solo" aria-label="发起对决" @change="act">
              <option disabled selected value="">发起对决</option>
              <option v-for="song in program.slice().reverse()" :key="song.id" :value="song.clip">
                {{ song.title }}
              </option>
            </select>
            <button
              v-if="!dance.rest"
              @click="festivalAction()"
              :disabled="dance.full && !dance.joined"
            >
              <kbd v-if="desktop">H</kbd>{{ dance.joined ? "退阵" : dance.full ? "已满" : "跟跳" }}
            </button>
            <button
              v-if="dance.joined && !dance.solo"
              @click="festivalAction(true)"
              title="切换队形并自动保存"
            >
              <kbd v-if="desktop">B</kbd>{{ dance.form }}
            </button>
          </div>
          <div class="valley-help" :class="{ aloft: mode === 'sword' }">
            <template v-if="desktop && cursorUnlocked">Tab 恢复环视 · </template>
            <template v-else
              >{{ desktop ? "Tab 解锁鼠标 · " : "" }}{{ locked ? "移动鼠标" : "拖动" }}环视 ·
            </template>
            滚轮缩放 · C 切换角色 · {{ mode === "walk" ? "WASD / 方向键移动" : "WASD 移动" }} ·
            {{ mode === "walk" ? "Shift 奔跑 · 空格跳跃" : "空格上升 ·  Shift 下降 ·  E 加速" }} · M
            地图 · Esc 返回
          </div>
          <a
            v-if="isRider(rider) && beast === 'mystic' && mode !== 'walk'"
            class="dragon-credit"
            href="/assets/avatars/mystic-license.txt"
            target="_blank"
            rel="noopener noreferrer"
            >魔龙 · An0n23 ↗</a
          >
          <div class="valley-touch">
            <div
              class="thumbstick"
              role="group"
              aria-label="方向摇杆"
              @pointerdown.prevent="grab"
              @pointermove.prevent="steer"
              @pointercancel="drop"
              @pointerup="drop"
              @lostpointercapture="drop"
            >
              <i ref="knob"></i>
            </div>
            <button class="mount-toggle" @click="switchRide">
              {{
                fixedMount[rider]
                  ? mountLabel
                  : mode === "sword"
                    ? "降落"
                    : mode === "walk"
                      ? isRider(rider)
                        ? "乘龙"
                        : "御剑"
                      : "起降"
              }}
            </button>
            <button
              v-for="(symbol, k) in {
                Space: mode === 'walk' ? '跳' : '升',
                ShiftLeft: '降',
              }"
              :key="k"
              @pointerdown.prevent="press($event, k)"
              @lostpointercapture="world.controls.key(k, false)"
              v-show="mode === 'sword' || k !== 'ShiftLeft'"
            >
              {{ symbol }}
            </button>
          </div>
        </template>
      </div>
    </Teleport>
    <span v-if="failed" class="roam-error">3D 漫游暂不可用</span>
  </div>
</template>
<style lang="scss">
.dance-show {
  position: absolute;
  top: 15%;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  color: #fff5cc;
  text-shadow:
    0 2px 7px #591700,
    0 0 18px #e57621;
  letter-spacing: 0.23em;
  font:
    italic 700 clamp(16px, 2vw, 28px) Georgia,
    serif;
  pointer-events: none;
}
.dance-hud {
  position: absolute;
  bottom: 88px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px 10px 18px;
  color: #fff6de;
  background: linear-gradient(105deg, #132c31f0, #213139e6);
  border: 1px solid #efca8a88;
  border-radius: 10px;
  box-shadow: 0 7px 18px #17262733;
  white-space: nowrap;
  text-align: left;
  strong {
    letter-spacing: 1px;
    color: #ffe3a4;
    font-size: 14px;
  }
  span {
    display: block;
    max-width: 36vw;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    opacity: 0.88;
  }
  select {
    cursor: pointer;
    background: #effbff12;
    color: #ffeac5;
    max-width: 6.5em;
    font: inherit;
    border: 1px solid #efca8a66;
    border-radius: 6px;
    padding: 8px 3px;
    option {
      background: #162e31;
    }
  }
  @media (max-width: 640px) {
    gap: 5px;
    padding: 7px;
    span {
      max-width: 21vw;
    }
    strong {
      font-size: 11px;
    }
  }
  button {
    color: #382712;
    background: #ffdea0;
    border-radius: 6px;
    border: 0;
    padding: 9px 12px;
    font: inherit;
    cursor: pointer;
  }
  button + button {
    background: #ffffff16;
    color: #ffe4b5;
  }
  kbd {
    padding-right: 7px;
    font: 600 13px system-ui;
  }
  @media (max-width: 850px), (pointer: coarse) {
    top: 76px;
    bottom: auto;
    gap: 5px;
    padding: 6px 8px;
    font-size: 12px;
    strong {
      font-size: 12px;
    }
    button {
      padding: 8px;
    }
  }
}
.garden-progress {
  display: block;
  height: 4px;
  border-radius: 5px;
  overflow: hidden;
  pointer-events: none;
  background: #291f1b59;
}
.garden-progress > span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #c66137, #ffd390);
  transition: width 0.13s linear;
}
.roam-anchor > .garden-progress {
  position: absolute;
  bottom: 12px;
  left: 5%;
  right: 5%;
  z-index: 5;
  box-shadow: 0 0 0 1px #fff5;
}
.ride-note .garden-progress {
  min-width: 136px;
  margin-top: 7px;
  background: #fff4;
}
.valley-bar nav .director {
  font-size: 13px;
  flex-shrink: 0;
  white-space: nowrap;
  border-left: 1px solid #fff3;
  padding-inline: 10px;
}
@media (max-width: 1020px) {
  .valley-bar {
    flex-wrap: wrap;
  }
  .valley-bar nav:last-child {
    margin-left: auto;
  }
}
@media (max-width: 680px) {
  .valley-bar .ride-note {
    top: 99px;
  }
  .valley-bar nav .director {
    padding-inline: 6px;
  }
}

.dragon-credit {
  position: absolute;
  z-index: 5;
  bottom: calc(4px + env(safe-area-inset-bottom));
  right: 16px;
  color: #fff;
  text-shadow:
    0 1px 3px #20130c,
    0 0 5px #20130c;
  font-size: 11px;
  line-height: 18px;
}
@media (pointer: coarse), (max-width: 700px) {
  .dragon-credit {
    right: 50%;
    transform: translateX(50%);
    white-space: nowrap;
  }
}
.valley-bar .height {
  align-self: center;
  padding-right: 9px;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: #ffddad;
}
.ride-note {
  position: absolute;
  left: 50%;
  top: 60px;
  transform: translateX(-50%);
  background: #271c19da;
  border-radius: 12px;
  padding: 11px 16px;
  white-space: nowrap;
}
@media (max-width: 540px) {
  .valley-bar .height {
    display: none;
  }
}
.garden-scene > :is(h1, .motto, .garden-clock, .garden-weather) {
  position: relative;
}
.garden-scene > h1 {
  pointer-events: none;
}
.roam-anchor,
.roam-window,
.into-valley {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
}
.roam-window {
  opacity: 0;
  transition: opacity 0.48s;
  outline: none;
  &.ready {
    opacity: 1;
  }
  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  &:not(.expanded)::after {
    pointer-events: none;
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(95deg, #fce7d6 0%, #fce6d3eb 20%, #fce6d342 43%, transparent 56%);
  }
  &.night:not(.expanded)::after {
    background: linear-gradient(94deg, #211d23f7, #24212b99 32%, transparent 67%);
  }
  &.concealed,
  &.concealed * {
    cursor: none !important;
  }
  &.expanded {
    position: fixed;
    inset: auto;
    z-index: 2147483646;
    color: white;
    user-select: none;
    font:
      14px/1.4 system-ui,
      sans-serif;
    canvas {
      touch-action: none;
      cursor: grab;
    }
    canvas:active {
      cursor: grabbing;
    }
  }
}
.roam-window .into-valley {
  background: none;
  border: 0;
  cursor: zoom-in;
  width: 100%;
  height: 100%;
  svg {
    position: absolute;
    right: 16px;
    bottom: 16px;
    color: white;
    background: #20191177;
    border-radius: 9px;
    padding: 6px;
    width: 32px;
    box-sizing: border-box;
  }
  &:hover svg {
    background: #201911cc;
  }
}
.fallback-tip,
.roam-error {
  position: absolute;
  bottom: 10px;
  right: 10px;
  background: #291e1da6;
  color: #fff;
  font-size: 12px;
  padding: 4px 9px;
  border-radius: 5px;
}
.fallback-tip {
  right: 58px;
  bottom: 20px;
}
.valley-bar,
.valley-help,
.valley-touch {
  position: absolute;
  display: flex;
  gap: 5px;
  align-items: center;
}
.valley-bar {
  inset: max(18px, env(safe-area-inset-top)) 2% auto;
  justify-content: space-between;
  pointer-events: none;
}
.valley-bar nav,
.valley-help,
.valley-touch {
  pointer-events: auto;
  color: #fff4e3;
  background-color: #251d1ad9;
  border: 1px solid #fff3;
  border-radius: 12px;
  padding: 4px;
  display: flex;
}
.valley-bar button,
.valley-touch button {
  touch-action: none;
  border: 0;
  border-radius: 8px;
  color: inherit;
  background: none;
  padding: 9px clamp(9px, 1.5vw, 19px);
  font: inherit;
  cursor: pointer;
}
.valley-bar button[aria-pressed="true"],
.valley-touch button:active {
  background: #fbead2;
  color: #4a2b1a;
}
.valley-bar button:hover {
  box-shadow: inset 0 0 0 1px #fce3c686;
}
.valley-help,
.valley-touch {
  bottom: max(env(safe-area-inset-bottom), 24px);
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
}
.valley-help {
  padding: 11px 19px;
  font-size: 13px;
  pointer-events: none;
}
.valley-touch {
  display: none;
}
@media (pointer: coarse), (max-width: 700px) {
  .valley-touch {
    display: flex;
  }
  .valley-touch button {
    font-size: 16px;
    min-width: 36px;
    height: 44px;
  }
  .valley-help {
    display: none;
  }
  .roam-window:not(.night, .expanded)::after {
    background: linear-gradient(90deg, #fce6d3fa, #fce6d3b8 43%, transparent 86%);
  }
}
@media (max-width: 385px) {
  .valley-bar button {
    padding: 8px 6px;
  }
}
.valley-bar select {
  background: transparent;
  color: inherit;
  border: 0;
  cursor: pointer;
  font: inherit;
  width: 59px;
  padding-left: 5px;
}
.valley-bar option {
  background: #322923;
  color: #fff;
}
@media (max-width: 700px) {
  .valley-bar {
    font-size: 13px;
    inset: 12px 8px auto;
  }
  .valley-bar nav {
    gap: 0;
    padding: 3px;
  }
  .valley-bar button {
    padding: 9px 6px;
  }
  .valley-bar select {
    width: 49px;
  }
  .valley-touch {
    bottom: 12px;
    gap: 1px;
  }
  .valley-touch button {
    padding: 5px 9px;
  }
}
@media (max-width: 370px) {
  .valley-bar {
    font-size: 12px;
  }
  .valley-bar button {
    padding-inline: 4px;
  }
}
.valley-help.aloft {
  animation: clear-flight 1s ease 3s both;
}
@keyframes clear-flight {
  to {
    opacity: 0;
  }
}
@media (max-width: 465px) {
  .valley-bar {
    flex-wrap: wrap;
    align-items: flex-start;
    row-gap: 6px;
  }
  .valley-bar nav:last-child {
    margin-left: auto;
  }
  .valley-bar .ride-note {
    top: 98px;
  }
}
.garden-audio {
  position: relative;
  display: flex;
  width: 38px;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
}
.garden-audio:focus-within,
.garden-audio:hover {
  background: #fff2;
}
.valley-bar .garden-audio select {
  position: absolute;
  inset: 0;
  opacity: 0;
  width: 100%;
  height: 100%;
}
.valley-bar .render-mode {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 0 7px 0 10px;
  border-inline: 1px solid #fff2;
}
.valley-bar .render-mode select {
  width: 70px;
  padding: 0 3px;
  height: 100%;
}
.render-mode small {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: #ffdda9;
  white-space: nowrap;
}
@media (max-width: 900px) {
  .render-mode small {
    display: none;
  }
}
@media (max-width: 700px) {
  .render-mode span {
    display: none;
  }
  .valley-bar .render-mode {
    padding: 0 1px;
  }
  .valley-bar .render-mode select {
    width: 62px;
  }
}
.valley-bar .change-rider {
  width: 99px;
}
@media (pointer: coarse), (max-width: 700px) {
  .valley-bar {
    flex-wrap: wrap;
    gap: 5px;
    align-items: flex-start;
    pointer-events: none;
  }
  .valley-bar nav {
    pointer-events: auto;
  }
  .valley-bar .change-rider {
    width: 86px;
  }
  .valley-bar nav:first-child button:first-child {
    display: none;
  }
  .valley-touch {
    bottom: calc(22px + env(safe-area-inset-bottom));
    left: calc(26px + env(safe-area-inset-left));
    right: calc(26px + env(safe-area-inset-right));
    transform: none;
    align-items: flex-end;
    justify-content: flex-end;
    gap: 12px;
    pointer-events: none;
    background: none;
    border: none;
    padding: 0;
    box-shadow: none;
    backdrop-filter: none;
  }
  .valley-touch .thumbstick,
  .valley-touch button {
    border: 1px solid #fff9;
    pointer-events: auto;
    background: #25190e61;
    box-shadow:
      0 2px 16px #20150b26,
      inset 0 0 14px #fff1;
    border-radius: 50%;
    touch-action: none;
    user-select: none;
    -webkit-touch-callout: none;
    color: white;
  }
  .valley-touch button {
    height: 54px;
    min-width: 54px;
    font-size: 15px;
    padding: 4px;
  }
  .valley-touch .mount-toggle {
    position: absolute;
    bottom: 66px;
    right: 0;
    font-size: 13px;
    max-width: 60px;
    white-space: normal;
  }
  .thumbstick {
    display: grid;
    place-items: center;
    width: clamp(98px, 26vw, 136px);
    aspect-ratio: 1;
    margin-right: auto;
  }
  .thumbstick i {
    width: 39%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #fff4e1df;
    box-shadow: 0 1px 7px #21140565;
    pointer-events: none;
  }
}
</style>
