<script setup>
import { track } from "../metrics.js";
import { ref, shallowRef, computed, nextTick, watch, onBeforeUnmount, onMounted } from "vue";
import { joinWorld, nickname, activity } from "../world/lobby.js";
import { defaultCrowd, maxCrowd, population } from "../world/population.js";
import GardenMap from "./GardenMap.vue";
const emit = defineEmits(["release", "focus", "spawn"]);
const hud = shallowRef({ tags: [], others: [], status: "连接中" });
const mini = ref();
const prefs = ref({ ...defaultCrowd });
const publicCount = computed(() => hud.value.residents?.shared ?? 0);
function saveCrowd() {
  if (lobby?.settings(prefs.value)) return close();
  error.value = "正在重连，请稍后再保存";
}
const panel = ref(""),
  input = ref(),
  draft = ref(""),
  error = ref(""),
  log = ref(),
  paint = shallowRef(null);
const folded = ref(matchMedia("(pointer: coarse), (max-width:700px)").matches),
  unread = ref(0);
const messages = ref([]);
let lobby,
  serial = 0;
function receive(m) {
  messages.value.push({ ...m, key: ++serial });
  if (messages.value.length > 60) messages.value.shift();
  if (folded.value) unread.value++;
  else nextTick(scroll);
}
function scroll() {
  if (log.value) log.value.scrollTop = log.value.scrollHeight;
}
function connect() {
  lobby = joinWorld(
    (data) => {
      hud.value = data;
    },
    (i) => emit("spawn", i),
    receive,
  );
}
function disconnect() {
  lobby?.close();
  lobby = null;
  messages.value = [];
  unread.value = 0;
  hud.value = { tags: [], others: [], status: "连接中" };
}
onMounted(() => {
  connect();
  import("../world/chart.js").then((module) => {
    paint.value = module.chart;
    renderMap();
  });
  window.addEventListener("pagehide", disconnect);
  window.addEventListener("pageshow", resume);
});
function resume() {
  if (!lobby) connect();
}
onBeforeUnmount(() => {
  window.removeEventListener("pagehide", disconnect);
  window.removeEventListener("pageshow", resume);
  disconnect();
});
// Only show one name when two heads project to the same spot. Give the speaker priority.
const labels = computed(() => {
  const tags = hud.value.tags,
    placed = tags.filter((t) => !t.player.npc);
  const crowd = tags
    .filter((t) => t.player.npc)
    .sort((a, b) => Number(!!b.player.speech) - Number(!!a.player.speech));
  for (const t of crowd) {
    const width = window.innerWidth / 100,
      height = window.innerHeight / 100;
    const margin = (t.player.speech ? 88 : 45) / width;
    const x = Math.min(100 - margin, Math.max(margin, t.x));
    if (
      t.y * height < 60 ||
      placed.some((k) => Math.abs(k.x - x) * width < 87 && Math.abs(k.y - t.y) * height < 32)
    )
      continue;
    placed.push({ ...t, x });
  }
  return placed;
});
const players = computed(() => {
  const { me, others } = hud.value;
  if (!me) return hud.value.offline ? [{ ...hud.value.offline, color: "#ffcc67" }] : [];
  return [me, ...others].map((p, i) => ({
    ...p,
    color: i ? "hsl(" + (parseInt(p.id.slice(-4), 16) % 360) + " 90% 76%)" : "#ffcc67",
  }));
});
function close() {
  panel.value = "";
  draft.value = "";
  error.value = "";
  emit("focus");
}
function fold() {
  if (panel.value) close();
  folded.value = !folded.value;
  unread.value = 0;
  nextTick(scroll);
}
async function show(type) {
  if (panel.value === type) return close();
  emit("release");
  panel.value = type;
  draft.value = type === "name" ? hud.value.me?.name || "" : "";
  error.value = "";
  if (type === "settings") prefs.value = { ...hud.value.residents.prefs };
  if (type === "chat") {
    folded.value = false;
    unread.value = 0;
  }
  if (type === "map") {
    emit("focus");
  }
  await nextTick();
  input.value?.focus();
  scroll();
  renderMap();
}
function renderMap() {
  if (panel.value !== "map" && mini.value && paint.value)
    paint.value(mini.value, players.value, hud.value.me?.id || "local", true);
}
watch([players, panel], renderMap, { flush: "post" });
function submit() {
  const value = draft.value.trim();
  if (panel.value === "name") {
    if (!/^[\p{L}\p{N} ·_-]{0,12}$/u.test(value)) {
      error.value = "限 12 字，可用中英文、数字、空格、·、- 和 _";
      return;
    }
    if (lobby?.rename(value)) return close();
  } else {
    if (!value) return close();
    if ([...value].length > 120) {
      error.value = "消息限 120 字";
      return;
    }
    if (lobby?.chat(value)) return close();
  }
  error.value = "正在重连，请稍后再试";
}
function key(e) {
  if (e.isComposing || e.keyCode === 229) return true;
  if (e.key === "Escape" && panel.value) {
    e.preventDefault();
    close();
    return true;
  }
  if (panel.value === "settings") return true;
  if (e.target.tagName === "INPUT") return true;
  if (e.code === "KeyM") {
    e.preventDefault();
    if (!e.repeat) {
      track("home", panel.value === "map" ? "mapClose" : "map");
      show("map");
    }
    return true;
  }
  if (panel.value === "map" || panel.value === "name") return true;
  if (e.key === "Enter" && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    if (!e.repeat) {
      track("home", "channel");
      show("chat");
    }
    return true;
  }
  return false;
}
defineExpose({
  key,
  panelOpen: () => Boolean(panel.value),
  mapOpen: () => panel.value === "map",
  peers: () => lobby?.peers,
  residents: () => lobby?.residents,
  tick: (...args) => lobby?.tick(...args),
});
</script>
<template>
  <div
    v-for="tag in labels"
    :key="tag.player.id"
    class="peer-tag"
    :class="{ resident: tag.player.npc }"
    :style="{ left: tag.x + '%', top: tag.y + '%' }"
  >
    <template v-if="tag.player.npc">
      <span v-if="tag.player.speech" class="speech">{{ tag.player.speech }}</span>
      <small>NPC</small> {{ tag.player.name }}
    </template>
    <template v-else
      >{{ nickname(tag.player) }}
      <small>{{ tag.ready ? activity(tag.player.pose) : "加载中" }}</small></template
    >
  </div>
  <button
    v-show="panel !== 'map'"
    class="radar"
    @click="show('map')"
    title="M · 展开地图"
    aria-label="小地图"
  >
    <canvas ref="mini" width="400" height="400"></canvas>
    <span>↑ 北</span><kbd>M</kbd>
  </button>
  <section class="world-dock" :class="{ writing: panel === 'chat' }" aria-label="世界频道">
    <div class="feed" v-if="!folded">
      <div class="lines" ref="log" role="log" aria-live="polite">
        <p v-if="!messages.length" class="quiet">进入庭院即可畅聊，离开后清空</p>
        <p v-for="m in messages" :key="m.key">
          <span v-if="m.id" :class="{ self: m.id === hud.me?.id }" :title="'ID ' + m.id"
            >[世界] {{ nickname(m) }} </span
          >{{ m.text }}
        </p>
      </div>
      <form v-if="panel === 'chat'" @submit.prevent="submit">
        <input
          ref="input"
          v-model="draft"
          aria-label="世界消息"
          placeholder="发给当前在线的所有人"
          maxlength="240"
          autocomplete="off"
          @keydown.enter.exact="
            (e) => {
              if (e.isComposing) e.preventDefault();
            }
          "
        />
        <button>发送</button><button type="button" @click="close" aria-label="取消发言">×</button>
      </form>
      <button v-else class="write" @click="show('chat')">说点什么… <kbd>Enter</kbd></button>
      <p v-if="panel === 'chat' && error">{{ error }}</p>
    </div>
    <div class="strip">
      <button @click="fold" :aria-expanded="!folded" aria-label="世界频道">
        世界 {{ folded ? "▴" : "▾" }}<b v-if="unread">{{ unread }}</b>
      </button>
      <button v-if="hud.me" class="alias" @click="show('name')" title="修改玩家名称">
        {{ nickname(hud.me) }} ✎
      </button>
      <button class="atlas-btn" @click="show('map')" aria-label="在线玩家">
        <i :class="{ live: hud.me }"></i>{{ hud.me ? players.length + " 人在线" : hud.status }}
      </button>
      <button class="gear" title="漫游设置 · NPC" aria-label="漫游设置" @click="show('settings')">
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        >
          <path d="M3 7h4m5 0h9M3 17h9m5 0h4" />
          <circle cx="9.5" cy="7" r="2.5" />
          <circle cx="14.5" cy="17" r="2.5" />
        </svg>
      </button>
    </div>
  </section>
  <div
    v-if="panel === 'name' || panel === 'map' || panel === 'settings'"
    class="curtain"
    @click.self="close"
  >
    <form v-if="panel === 'name'" class="identity" @submit.prevent="submit">
      <header>漫游名号<button type="button" @click="close">×</button></header>
      <p>ID {{ hud.me?.id }} · 本浏览器保存</p>
      <input
        ref="input"
        v-model="draft"
        placeholder="输入昵称，留空恢复默认"
        aria-label="昵称"
        maxlength="24"
        autocomplete="off"
      />
      <p>{{ error || "最多 12 字，所有在线玩家可见" }}</p>
      <button class="save">保存</button>
    </form>
    <form
      v-else-if="panel === 'settings'"
      class="identity preferences"
      @submit.prevent="saveCrowd"
      role="dialog"
      aria-label="漫游设置"
    >
      <header>漫游设置<button type="button" @click="close" aria-label="关闭设置">×</button></header>
      <p>{{ hud.me ? "ID " + hud.me.id + " · 按当前身份保存" : hud.status }}</p>
      <div class="row">
        场景 NPC<button
          type="button"
          class="switch"
          role="switch"
          aria-label="启用 NPC"
          :aria-checked="prefs.enabled"
          @click="prefs.enabled = !prefs.enabled"
        >
          <span />
        </button>
      </div>
      <fieldset :disabled="!prefs.enabled">
        <div class="visibility">
          <button type="button" :aria-pressed="!prefs.shared" @click="prefs.shared = false">
            仅自己可见
          </button>
          <button type="button" :aria-pressed="prefs.shared" @click="prefs.shared = true">
            全局可见
          </button>
        </div>
        <label class="row" for="npc-count"
          >NPC 数量 <strong>{{ prefs.count }} 位</strong></label
        >
        <input id="npc-count" type="range" min="1" :max="maxCrowd" v-model.number="prefs.count" />
      </fieldset>
      <p v-if="error">{{ error }}</p>
      <p v-else-if="!prefs.enabled">关闭后隐藏所有 NPC，仍能看见在线玩家。</p>
      <p v-else>
        {{
          prefs.shared ? "在线时与其他玩家共享，多人开启取最高数量。" : "自己添加的 NPC 仅你可见。"
        }}<br />当前全局 {{ publicCount }} 位 · 本地共
        {{ population(hud.residents.prefs, publicCount) }} 位
      </p>
      <button class="save" :disabled="!hud.me">保存设置</button>
    </form>
    <GardenMap v-else :players="players" :paint="paint" :status="hud.status" @close="close" />
  </div>
</template>
<style scoped>
.world-dock,
.peer-tag,
.curtain {
  position: absolute;
  color: #fff3dd;
  font:
    13px/1.5 system-ui,
    sans-serif;
  letter-spacing: 0.02em;
}
.peer-tag {
  transform: translate(-50%, -100%);
  pointer-events: none;
  white-space: nowrap;
  border-radius: 14px;
  background: #241910bd;
  padding: 3px 10px;
  text-shadow: 0 1px 3px #331c12;
  box-shadow: 0 1px 6px #1c18152b;
}
.peer-tag.resident {
  background: #223029bb;
  color: #fff5dc;
  font-size: 12px;
  padding: 2px 8px;
}
.peer-tag.resident small {
  color: #bbdbc2;
  margin: 0 3px 0 0;
  font: 10px system-ui;
}
.speech {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: calc(100% + 6px);
  background: #ffefd7f5;
  color: #362415;
  padding: 6px 11px;
  border-radius: 10px;
  text-shadow: none;
}
.gear {
  display: grid;
  place-items: center;
  color: #f7dbaf;
}
.preferences {
  max-height: 90dvh;
  overflow: auto;
  overscroll-behavior: contain;
}
.preferences .row,
.visibility {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.preferences .row {
  font-size: 14px;
}
.preferences fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.preferences fieldset:disabled,
.preferences .save:disabled {
  opacity: 0.45;
}
.visibility {
  margin: 14px 0;
  background: #160e0999;
  padding: 3px;
  border-radius: 10px;
}
.visibility button {
  flex: 1;
}
.visibility [aria-pressed="true"] {
  color: #ffe3b8;
  background: #73523b;
}
.preferences strong {
  color: #ffdcac;
}
.preferences input[type="range"] {
  cursor: pointer;
  height: 26px;
  padding: 0;
  accent-color: #ecbb85;
  margin: 5px 0 0;
}
.preferences .switch {
  background: #675d55;
  padding: 3px;
  border-radius: 16px;
  width: 42px;
}
.switch span {
  display: block;
  border-radius: 50%;
  background: #fff9e9;
  width: 18px;
  height: 18px;
  transition: transform 0.18s;
}
.preferences .switch[aria-checked="true"] {
  background: #a45331;
}
.switch[aria-checked="true"] span {
  transform: translateX(18px);
}
.peer-tag small,
header small {
  color: #fad5a1;
  margin-left: 5px;
}
.world-dock {
  z-index: 3;
  bottom: max(23px, env(safe-area-inset-bottom));
  left: max(2%, env(safe-area-inset-left));
  width: min(338px, 95%);
  text-align: left;
  pointer-events: none;
}
.strip,
.feed,
.identity {
  border: 1px solid #ffe8c632;
  border-radius: 12px;
  background: #261d18dc;
  box-shadow: 0 4px 22px #2010041f;
  pointer-events: auto;
}
.strip,
header,
form:not(.identity),
.write {
  display: flex;
  align-items: center;
  gap: 4px;
}
button,
input {
  font: inherit;
  color: inherit;
  border: 0;
  background: none;
  padding: 8px;
  cursor: pointer;
  border-radius: 8px;
  white-space: nowrap;
}
button:hover,
.chosen {
  background: #fff1dd1a;
}
input {
  background: #100d0b66;
  border: 1px solid #fff3;
  cursor: text;
  min-width: 0;
  flex: 1;
  user-select: text;
}
input:focus {
  outline: 1px solid #e9bb81;
}
.strip {
  width: fit-content;
  max-width: 100%;
  padding: 2px;
}
.alias {
  color: #ffdda6;
  max-width: 108px;
  overflow: hidden;
  text-overflow: ellipsis;
}
i {
  display: inline-block;
  width: 7px;
  height: 7px;
  background: #ddb47c;
  border-radius: 50%;
  margin: 0 6px 2px 0;
}
.live {
  background: #9ad8aa;
}
kbd {
  font: 11px system-ui;
  color: #ebd5b8;
  border: 1px solid #ffe1bb4d;
  border-radius: 4px;
  padding: 1px 4px;
}
.feed {
  margin-bottom: 6px;
  padding: 8px 10px;
  background: linear-gradient(115deg, #201610ca, #2219138c);
  text-shadow: 0 1px 3px #17110d;
}
.lines {
  max-height: min(162px, 24vh);
  overflow: auto;
  overflow-wrap: anywhere;
  user-select: text;
  overscroll-behavior: contain;
}
p {
  margin: 3px 0;
  line-height: 1.55;
}
.lines span {
  color: #ffd293;
}
.lines .self {
  color: #a5e3ca;
}
.quiet {
  color: #e3d5c3;
  font-size: 12px;
}
.write {
  width: 100%;
  justify-content: space-between;
  padding: 5px 3px;
  color: #ead9bf;
}
.strip b {
  color: #ffbd83;
  margin-left: 3px;
}
.curtain {
  inset: 0;
  background: #1b140f5e;
  display: grid;
  place-items: center;
  z-index: 6;
}
.identity {
  background: #2a221cf5;
  padding: 16px;
  text-align: left;
}
.identity {
  width: min(330px, 94vw);
}
.identity p {
  color: #d9c8b0;
  margin: 12px 0;
}
.identity input,
.save {
  width: 100%;
}
.save {
  background: #f5dbb5;
  color: #402c20;
}
header {
  font: 600 20px serif;
  grid-column: 1/-1;
  padding: 0 4px;
}
header small {
  font: 13px system-ui;
}
header button {
  margin-left: auto;
  font: 22px/1 system-ui;
  padding: 5px 10px;
}
canvas {
  width: 100%;
  height: 100%;
}
@media (max-width: 1400px) {
  .world-dock {
    bottom: 76px;
  }
}
@media (pointer: coarse), (max-width: 700px) {
  .world-dock {
    bottom: calc(148px + env(safe-area-inset-bottom));
    font-size: 12px;
    width: min(330px, 96vw);
  }
  .world-dock.writing {
    bottom: max(12px, env(safe-area-inset-bottom));
  }
  .strip button {
    padding: 8px 6px;
  }
  kbd {
    display: none;
  }
}
@media (max-height: 500px) {
  .world-dock {
    bottom: 8px;
    left: 50%;
    transform: translateX(-50%);
    width: min(48vw, 318px);
  }
  .strip {
    margin: auto;
  }
  .lines {
    max-height: 76px;
  }
}

.radar {
  position: absolute;
  z-index: 2;
  right: max(2%, env(safe-area-inset-right));
  bottom: max(24px, env(safe-area-inset-bottom));
  width: clamp(150px, 14vw, 224px);
  aspect-ratio: 1;
  padding: 0;
  overflow: hidden;
  display: block;
  background: #27332c;
  border: 2px solid #ffe8baa8;
  box-shadow: 0 2px 16px #24170e45;
  border-radius: 11px;
}
.radar canvas {
  display: block;
}
.radar span,
.radar kbd {
  position: absolute;
  color: #fff4dc;
  background: #261b12aa;
  line-height: 18px;
  font-size: 12px;
  border-radius: 4px;
  padding: 0 5px;
}
.radar span {
  top: 6px;
  left: 6px;
}
.radar kbd {
  bottom: 6px;
  right: 6px;
}
@media (max-width: 990px) {
  .radar {
    bottom: 76px;
  }
}
@media (pointer: coarse), (max-width: 700px) {
  .radar {
    bottom: calc(154px + env(safe-area-inset-bottom));
    width: clamp(94px, 24vw, 135px);
    right: max(3%, env(safe-area-inset-right));
  }
  .radar span {
    font-size: 10px;
    top: 3px;
    left: 3px;
  }
  .strip {
    gap: 0;
    font-size: 12px;
  }
  .strip button {
    padding-inline: 6px;
  }
  .world-dock:not(.writing) {
    max-width: calc(94vw - clamp(94px, 24vw, 135px));
  }
  .alias {
    min-width: 0;
    flex-shrink: 1;
  }
}
@media (max-height: 500px) and (orientation: landscape) {
  .radar {
    width: clamp(82px, 24vh, 110px);
    bottom: calc(145px + env(safe-area-inset-bottom));
  }
}
</style>
