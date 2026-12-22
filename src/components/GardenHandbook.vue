<script setup>
import { ref, computed, onBeforeUnmount } from "vue";
const props = defineProps({ request: { type: Function, required: true } });
const dialog = ref(null),
  duration = ref(7),
  unit = ref(1440),
  quota = ref(10);
const shares = ref([]),
  busy = ref(false),
  error = ref(""),
  message = ref(""),
  fallback = ref(null),
  manualUrl = ref("");
const now = ref(Date.now()),
  offset = ref(0),
  confirming = ref("");
const maxDuration = computed(() => Math.floor(525600 / unit.value));
const date = (n) => new Date(n).toLocaleString("zh-CN", { hour12: false });
const status = (s) =>
  s.revoked ? "已撤销" : s.expires <= now.value ? "已过期" : s.used >= s.quota ? "已用完" : "有效";
const url = (s) => location.origin + "/api/garden/handbook/read#" + s.token;
let tick;
function reset() {
  message.value = error.value = manualUrl.value = confirming.value = "";
}
async function run(fn) {
  if (busy.value) return;
  reset();
  busy.value = true;
  try {
    await fn();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function load() {
  const data = await props.request("handbook/shares");
  now.value = data.now;
  offset.value = data.now - Date.now();
  shares.value = data.shares;
}
function show() {
  dialog.value.showModal();
  tick = setInterval(() => (now.value = Date.now() + offset.value), 1000);
  run(load);
}
function stop() {
  clearInterval(tick);
  reset();
}
onBeforeUnmount(stop);
async function copy(s) {
  const link = url(s);
  try {
    await navigator.clipboard.writeText(link);
    message.value = "链接已复制。";
  } catch {
    manualUrl.value = link;
    message.value = "浏览器未允许自动复制，请选中下方链接复制。";
  }
}
function create() {
  run(async () => {
    const s = await props.request("handbook/shares", "POST", {
      minutes: duration.value * unit.value,
      quota: quota.value,
    });
    now.value = s.created;
    offset.value = s.created - Date.now();
    shares.value.unshift(s);
    await copy(s);
  });
}
function revoke(s) {
  if (confirming.value !== s.token) {
    reset();
    confirming.value = s.token;
    return;
  }
  run(async () => {
    await props.request("handbook/revoke", "POST", { token: s.token });
    await load();
    message.value = "链接已撤销。";
  });
}
</script>
<template>
  <div class="book">
    <div class="tools">
      <strong>庭院漫游开发与画质优化手册</strong>
      <a href="/api/garden/handbook" target="_blank" rel="noopener">新窗口阅读 ↗</a>
      <button class="primary" @click="show">分享手册</button>
    </div>
    <iframe title="庭院漫游开发与画质优化手册" src="/api/garden/handbook"></iframe>
    <dialog ref="dialog" aria-labelledby="share-title" @close="stop">
      <div class="row">
        <h2 id="share-title">分享开发手册</h2>
        <button @click="dialog.close()">关闭</button>
      </div>
      <p>
        持链接者无需登录。每次打开或刷新并取得正文计 1 次，切换章节不计次。到期或用完次数即失效。
      </p>
      <form @submit.prevent="create">
        <label
          >有效期<span class="duration"
            ><input
              aria-label="有效期"
              type="number"
              v-model.number="duration"
              min="1"
              :max="maxDuration"
              required
            />
            <select v-model="unit" aria-label="时间单位">
              <option :value="1440">天</option>
              <option :value="60">小时</option>
              <option :value="1">分钟</option>
            </select></span
          ></label
        >
        <label
          >查阅次数<input type="number" min="1" max="10000" v-model.number="quota" required
        /></label>
        <button class="primary" :disabled="busy">生成并复制链接</button>
      </form>
      <small>最长 365 天，最多 10,000 次。链接失效后无法收回已保存的副本。</small>
      <p v-if="message || error" role="status">{{ error || message }}</p>
      <input
        v-if="manualUrl"
        ref="fallback"
        aria-label="手动复制链接"
        readonly
        :value="manualUrl"
        @focus="fallback.select()"
        @click="fallback.select()"
      />
      <div class="row history">
        <h3>分享记录</h3>
        <button :disabled="busy" @click="run(load)">刷新次数</button>
      </div>
      <p v-if="!shares.length && !busy && !error">还没有分享链接</p>
      <div class="records">
        <div v-for="s in shares" :key="s.token" class="record">
          <div>
            <b :class="{ live: status(s) === '有效' }">{{ status(s) }}</b> · 已查阅 {{ s.used }} /
            {{ s.quota }} 次
            <small>到期 {{ date(s.expires) }}</small>
            <small>创建 {{ date(s.created) }} · {{ s.token.slice(-6) }}</small>
          </div>
          <div v-if="status(s) === '有效'" class="actions">
            <button :disabled="busy" @click="run(() => copy(s))">复制链接</button>
            <button :disabled="busy" @click="revoke(s)">
              {{ confirming === s.token ? "确认撤销" : "撤销" }}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  </div>
</template>
<style scoped>
.book {
  margin-top: 18px;
}
.tools,
.row,
.record,
.actions,
.duration {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.tools {
  padding: 14px 0;
  border-top: 1px solid var(--line);
}
.tools strong,
.row h2,
.row h3,
.record > div:first-child {
  margin-right: auto;
}
.tools strong {
  font: 600 18px var(--serif);
}
a,
.live,
p[role] {
  color: var(--accent);
}
button,
input,
select {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 9px 12px;
  color: var(--text);
  font: inherit;
  min-width: 0;
}
button {
  cursor: pointer;
}
button:hover {
  background: var(--raised);
  color: var(--accent);
}
button:disabled {
  opacity: 0.55;
  cursor: wait;
}
.primary,
.primary:hover {
  background: #a84d2d;
  color: white;
}
iframe {
  border: 1px solid var(--line);
  width: 100%;
  height: 80vh;
  height: 80dvh;
  min-height: 430px;
  border-radius: 12px;
  display: block;
}
dialog {
  margin: auto;
  background: var(--bg);
  color: var(--text);
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: 16px;
  width: min(590px, 94vw);
  max-height: 90dvh;
  overflow: auto;
  overscroll-behavior: contain;
}
dialog::backdrop {
  background: #1e17136b;
}
h2 {
  font: 600 22px var(--serif);
}
h3 {
  font-size: 16px;
}
p,
small {
  color: var(--muted);
  line-height: 1.65;
}
p {
  margin: 14px 0;
}
small {
  display: block;
  font-size: 12px;
  margin-top: 5px;
}
form {
  display: grid;
  grid-template-columns: 1.6fr 1fr auto;
  align-items: end;
  gap: 12px;
  margin: 18px 0 10px;
}
input {
  display: block;
  width: 100%;
}
label > input,
.duration {
  margin-top: 7px;
}
.duration {
  flex-wrap: nowrap;
  gap: 5px;
}
.duration input {
  flex: 1;
}
select {
  appearance: auto;
  padding-inline: 6px;
}
.history {
  padding-top: 18px;
  margin: 18px 0 5px;
  border-top: 1px solid var(--line);
}
.records {
  max-height: 35dvh;
  overflow: auto;
}
.record {
  border-top: 1px solid var(--line);
  padding: 13px 0;
}
.record button {
  font-size: 13px;
  padding: 7px 10px;
}
@media (max-width: 580px) {
  .tools strong {
    width: 100%;
  }
  .tools a {
    margin-right: auto;
  }
  dialog {
    padding: 16px;
  }
  form {
    grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  }
  form button {
    grid-column: 1/-1;
  }
}
</style>
