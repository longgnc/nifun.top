<script setup>
import { onMounted, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { mapView } from "../world/mapView.js";
import { nickname, activity } from "../world/lobby.js";
import { names } from "../world/companions.js";

const props = defineProps({
  players: { type: Array, required: true },
  paint: Function,
  status: String,
});
const emit = defineEmits(["close"]);
const canvas = ref(),
  pins = shallowRef([]),
  scale = ref(1),
  wide = ref(false),
  following = ref(""),
  meters = ref(100),
  bar = ref(100);
const map = mapView(),
  pointers = new Map();
let observer, frame;
function refresh() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!canvas.value || !props.paint) return;
    const w = canvas.value.clientWidth,
      h = canvas.value.clientHeight;
    if (w < 2 || h < 2) return;
    map.resize(w, h);
    map.track(props.players);
    wide.value = map.view.wide;
    following.value = map.view.follow;
    scale.value = map.view.zoom;
    const s = map.view.base * scale.value;
    meters.value = [1, 2, 5, 10, 20, 50, 100, 200, 500].filter((k) => k * s <= 110).at(-1) || 1;
    bar.value = s * meters.value;
    pins.value = props.paint(canvas.value, props.players, null, false, map);
  });
}
watch(() => [props.players, props.paint], refresh);
onMounted(() => {
  observer = new ResizeObserver(refresh);
  observer.observe(canvas.value);
  refresh();
});
onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
});
function locate(id = props.players[0]?.id) {
  if (id) {
    map.locate(id);
    refresh();
  }
}
function overview() {
  map.reset();
  refresh();
}
function zoom(factor, x, y) {
  map.zoom(factor, x, y);
  refresh();
}
function wheel(e) {
  zoom(Math.exp(-Math.max(-240, Math.min(240, e.deltaY)) * 0.002), e.offsetX, e.offsetY);
}
function start(e) {
  if (e.button !== 0) return;
  canvas.value.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
}
function gesture() {
  const [a, b] = [...pointers.values()];
  return b
    ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]
    : [a[0], a[1], 1];
}
function move(e) {
  if (!pointers.has(e.pointerId)) return;
  const [x, y, d] = gesture();
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  const [u, v, r] = gesture();
  map.pan(u - x, v - y);
  if (d > 0 && r !== d) map.zoom(r / d, u, v);
  refresh();
}
function end(e) {
  pointers.delete(e.pointerId);
}
</script>
<template>
  <section class="expanse" aria-label="蓬莱舆图">
    <canvas
      ref="canvas"
      aria-label="地图上的玩家位置和轨迹"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="end"
      @lostpointercapture="end"
      @wheel.prevent="wheel"
      @dblclick="zoom(2, $event.offsetX, $event.offsetY)"
    ></canvas>
    <div class="vignette"></div>
    <button
      v-for="{ p, x, y, width, height } in pins"
      :key="p.id"
      class="pin"
      :class="{ tracked: p.id === following }"
      :style="{
        left: x + 'px',
        top: y + 'px',
        width: width + 'px',
        height: height + 'px',
        '--tint': p.color,
      }"
      :title="
        '跟随 ' +
        nickname(p) +
        ' · ' +
        names[p.pose.rider] +
        ' · ' +
        Math.round(p.pose.y - p.pose.ground) +
        ' m'
      "
      @click="locate(p.id)"
    >
      <span
        ><strong>{{ nickname(p) }}{{ p.id === players[0].id && p.name ? " · 我" : "" }}</strong
        ><small>{{ activity(p.pose) }}</small></span
      >
      <code>ID {{ p.id }}</code>
    </button>
    <header>
      <div class="heading">
        蓬莱舆图<small>{{ status === "在线" ? players.length + " 人在线" : status }}</small>
      </div>
      <button @click="emit('close')" aria-label="关闭地图"><kbd>M</kbd> 关闭 ×</button>
    </header>
    <div class="north">{{ wide ? "← 北" : "↑ 北" }}</div>
    <div class="legend"><span :style="{ width: bar + 'px' }"></span>{{ meters }} m</div>
    <footer>
      <button
        @click="locate()"
        :class="{ on: following && following === players[0]?.id }"
        aria-label="定位自己"
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          stroke="currentColor"
          fill="none"
          stroke-width="2"
        >
          <circle cx="12" cy="12" r="7" />
          <path d="M12 1v5m0 12v5M1 12h5m12 0h5" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" /></svg
        >定位自己
      </button>
      <button @click="overview">全图</button>
      <button aria-label="缩小地图" :disabled="scale <= 1" @click="zoom(0.5)">−</button>
      <small>{{ Number(scale.toFixed(1)) }}×</small>
      <button aria-label="放大地图" :disabled="scale >= 64" @click="zoom(2)">＋</button>
    </footer>
  </section>
</template>
<style scoped>
.expanse,
canvas,
.vignette {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.expanse {
  background: #243a31;
  overflow: hidden;
  font:
    14px/1.3 system-ui,
    sans-serif;
  text-align: left;
  user-select: none;
}
canvas {
  touch-action: none;
  cursor: grab;
}
canvas:active {
  cursor: grabbing;
}
.vignette {
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 48%, transparent 57%, #100e0b59);
}
button,
header,
footer,
.pin span,
.heading {
  display: flex;
  align-items: center;
  gap: 8px;
}
button,
.heading,
footer,
.north {
  background: #201d18e8;
  color: #fff4df;
  border: 1px solid #f6ddae44;
  border-radius: 9px;
  box-shadow: 0 3px 12px #120b0829;
}
button {
  cursor: pointer;
  padding: 10px 14px;
  font: inherit;
  white-space: nowrap;
}
button:hover,
button.on {
  background: #523f2c;
}
button:disabled {
  opacity: 0.4;
}
header {
  position: absolute;
  left: max(20px, env(safe-area-inset-left));
  right: max(20px, env(safe-area-inset-right));
  top: max(17px, env(safe-area-inset-top));
  justify-content: space-between;
  pointer-events: none;
}
header button {
  pointer-events: auto;
}
.heading {
  padding: 9px 15px;
  font: 600 20px serif;
  letter-spacing: 2px;
  gap: 15px;
}
.heading small {
  font: 12px system-ui;
  color: #f2d09b;
  letter-spacing: 0;
}
kbd {
  padding: 0 5px;
  border: 1px solid #ffffff4d;
  border-radius: 4px;
}
.pin {
  position: absolute;
  display: block;
  padding: 4px 9px;
  border-left: 3px solid var(--tint);
  border-radius: 7px;
}
.pin span {
  justify-content: space-between;
  gap: 3px;
}
.pin strong {
  color: var(--tint);
  text-overflow: ellipsis;
  overflow: hidden;
  font-size: 14px;
}
.pin small {
  color: #fff2d9;
  font-size: 11px;
}
.pin code {
  display: block;
  text-align: left;
  font:
    12px/1.45 ui-monospace,
    monospace;
  color: #fff8e8;
  letter-spacing: 0.6px;
}
.tracked {
  outline: 1px solid var(--tint);
}
footer {
  position: absolute;
  bottom: max(18px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  padding: 4px;
  gap: 3px;
}
footer button {
  background: none;
  border: none;
  padding: 9px 13px;
  box-shadow: none;
}
footer small {
  min-width: 40px;
  text-align: center;
  color: #ffd995;
}
.north,
.legend {
  position: absolute;
  pointer-events: none;
  text-shadow: 0 1px 4px #000;
  left: 22px;
}
.north {
  top: max(78px, calc(env(safe-area-inset-top) + 58px));
  padding: 4px 11px;
}
.legend {
  bottom: 27px;
  font: 12px system-ui;
}
.legend span {
  display: block;
  border: solid #fff3d3;
  border-width: 0 1px 2px;
  height: 6px;
  margin-bottom: 4px;
}
@media (max-width: 620px), (max-height: 480px) {
  .heading {
    font-size: 16px;
    padding: 7px 10px;
    gap: 9px;
  }
  header {
    top: max(9px, env(safe-area-inset-top));
    left: max(10px, env(safe-area-inset-left));
    right: max(10px, env(safe-area-inset-right));
  }
  .pin {
    padding: 3px 6px;
  }
  .pin strong {
    font-size: 11px;
  }
  .pin code {
    font-size: 11px;
  }
  footer {
    bottom: max(9px, env(safe-area-inset-bottom));
  }
  button,
  footer button {
    padding: 7px 10px;
    font-size: 13px;
  }
  .north {
    top: 54px;
    left: 10px;
    font-size: 11px;
  }
  .legend,
  kbd {
    display: none;
  }
}
</style>
