<script setup>
import { ref, watch } from "vue";
import { pages } from "../metrics.js";
const props = defineProps({ report: Object, request: Function });
const search = ref(""),
  sessions = ref([]),
  active = ref(null),
  steps = ref([]),
  more = ref(false),
  next = ref(false),
  offset = ref(0),
  shown = ref(false),
  busy = ref(false),
  error = ref("");
const date = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const time = (n) => date.format(n);
function masked(ip) {
  if (!ip) return "IP 未识别";
  return ip.includes(":") ? ip.split(":").slice(0, 2).join(":") + ":…" : ip.replace(/\.\d+$/, ".*");
}
let generation = 0;
async function inspect(row, append = false) {
  const id = ++generation;
  if (!append) {
    active.value = row;
    steps.value = [];
    next.value = shown.value = false;
  }
  busy.value = true;
  error.value = "";
  try {
    const data = await props.request("trails", "POST", {
      sid: row.sid,
      offset: steps.value.length,
    });
    if (generation !== id) return;
    steps.value.push(...data.rows);
    next.value = data.more;
  } catch (e) {
    if (id === generation) error.value = e.message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
async function load(start = 0) {
  const id = ++generation;
  busy.value = true;
  error.value = "";
  active.value = null;
  sessions.value = [];
  steps.value = [];
  try {
    const data = await props.request("trails", "POST", {
      days: props.report.days,
      q: search.value,
      offset: start,
    });
    if (id !== generation) return;
    sessions.value = data.rows;
    more.value = data.more;
    offset.value = start;
    if (sessions.value.length) await inspect(sessions.value[0]);
  } catch (e) {
    if (id === generation) error.value = e.message;
  } finally {
    if (id === generation) busy.value = false;
  }
}
const root = ref();
defineExpose({
  findPlayer(id) {
    search.value = id;
    root.value.scrollIntoView({ block: "start" });
    load();
  },
});
watch(
  () => props.report,
  () => load(),
  { immediate: true },
);
</script>
<template>
  <section class="trails" ref="root">
    <header>
      <h2>
        访问路径 <small>{{ report.days === 1 ? "今天" : "近 7 天" }} · 北京时间</small>
      </h2>
      <form @submit.prevent="load()">
        <input
          type="search"
          v-model.trim="search"
          maxlength="64"
          placeholder="城市、IP、昵称或 ID"
          aria-label="筛选访问路径"
          @search="!search && load()"
        /><button>查询</button
        ><button
          type="button"
          v-if="search"
          @click="
            search = '';
            load();
          "
        >
          清除
        </button>
      </form>
    </header>
    <p class="hint">
      选择一次访问查看先后顺序。30 分钟无操作后重新计次，明细保留 7
      天。城市由天气服务按网络估算，代理可能影响结果。
    </p>
    <p role="alert" v-if="error">{{ error }}</p>
    <div v-if="sessions.length" class="columns">
      <div>
        <div class="visits">
          <button
            v-for="v in sessions"
            :key="v.sid"
            :aria-pressed="active?.sid === v.sid"
            @click="inspect(v)"
          >
            <span
              ><strong>{{ v.city || "城市未识别" }}</strong> {{ v.name || v.id || "访客" }}</span
            ><span>{{ v.steps }} 步</span> <small>{{ masked(v.ip) }}</small
            ><small>{{ time(v.first) }}</small>
          </button>
        </div>
        <footer v-if="offset || more">
          <button :disabled="!offset || busy" @click="load(offset - 15)">上一页</button
          >{{ offset / 15 + 1
          }}<button :disabled="!more || busy" @click="load(offset + 15)">下一页</button>
        </footer>
      </div>
      <article v-if="active" :key="active.sid">
        <header>
          <strong
            >{{ active.city || "城市未识别" }} ·
            {{ active.name || (active.id ? "旅人" : "访客") }}</strong
          >
          <button v-if="active.ip" class="ip" @click="shown = !shown">
            {{ shown ? active.ip : masked(active.ip) }} · {{ shown ? "隐藏" : "显示 IP" }}
          </button>
          <small v-else>IP 未识别</small>
        </header>
        <p>
          {{ time(active.first) }} 至 {{ time(active.last) }}
          <span v-if="active.id"> · 玩家 ID {{ active.id }}</span>
        </p>
        <ol>
          <li v-for="s in steps" :key="s.seq">
            <small>{{ s.seq }}</small
            ><time :title="time(s.at)">{{ time(s.at).slice(-8) }}</time>
            <span
              ><small>{{ s.target === "view" ? "浏览" : pages[s.page] }}</small
              >{{
                s.target === "view" ? [pages[s.page], s.label].filter(Boolean).join(" / ") : s.label
              }}</span
            >
          </li>
          <li v-if="next">
            <button :disabled="busy" @click="inspect(active, true)">继续查看</button>
          </li>
        </ol>
        <p v-if="busy">正在读取…</p>
      </article>
    </div>
    <p v-else-if="!error">{{ busy ? "正在读取…" : "暂无符合条件的访问记录" }}</p>
  </section>
</template>
<style scoped>
.trails {
  scroll-margin-top: 145px;
  border: 1px solid var(--line);
  border-radius: 15px;
  background: var(--surface);
  padding: 19px;
  min-width: 0;
}
header,
form,
footer {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
header {
  justify-content: space-between;
}
footer {
  justify-content: center;
  padding-top: 8px;
}
h2 {
  font: 600 19px var(--serif);
}
h2 small {
  margin-left: 8px;
}
small,
p,
time {
  font: 400 13px/1.6 system-ui;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
p {
  margin: 7px 0 13px;
}
button,
input {
  border: 1px solid var(--line);
  background: var(--surface);
  color: inherit;
  font: inherit;
  border-radius: 9px;
  padding: 7px 10px;
}
button:hover,
button[aria-pressed="true"] {
  background: var(--raised);
  color: var(--accent);
}
input {
  width: 190px;
  max-width: 54vw;
}
.columns {
  display: grid;
  grid-template-columns: minmax(310px, 36%) minmax(0, 1fr);
  gap: 22px;
}
.visits,
ol {
  max-height: 342px;
  overflow: auto;
  overscroll-behavior: contain;
}
.visits button {
  display: grid;
  grid-template-columns: 1fr auto;
  width: 100%;
  gap: 5px;
  text-align: left;
  border: 0;
  border-bottom: 1px solid var(--line);
  border-radius: 0;
  padding: 11px 12px;
  overflow-wrap: anywhere;
}
.visits button[aria-pressed="true"] {
  box-shadow: inset 3px 0 var(--accent);
}
.visits button :nth-child(even) {
  text-align: right;
}
.visits strong {
  margin-right: 6px;
}
article {
  min-width: 0;
  overflow-wrap: anywhere;
}
.ip {
  font-size: 13px;
  color: var(--accent);
  overflow-wrap: anywhere;
}
ol {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 280px;
}
li {
  display: grid;
  grid-template-columns: 38px 76px 1fr;
  align-items: baseline;
  padding: 9px 0;
  border-top: 1px solid var(--line);
}
li > small {
  color: var(--accent);
}
li span small {
  display: inline-block;
  min-width: 68px;
  margin-right: 7px;
}
li button {
  grid-column: 1/-1;
}
@media (max-width: 820px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .visits {
    max-height: 152px;
  }
  .trails {
    padding: 12px;
  }
  li {
    grid-template-columns: 28px 65px 1fr;
  }
  li span small {
    min-width: auto;
  }
}
</style>
