<script setup>
import { computed, ref, watch } from "vue";
import GardenTrails from "./GardenTrails.vue";
import { pages } from "../metrics.js";
const props = defineProps({ report: Object, busy: Boolean, request: Function });
defineEmits(["refresh"]);
const paths = ref();
const query = ref(""),
  area = ref(""),
  limit = ref(15),
  clickLimit = ref(15);
const players = computed(() =>
  props.report.players
    .filter((p) => (name(p) + " " + p.id).toLowerCase().includes(query.value.trim().toLowerCase()))
    .sort((a, b) => Number(b.online) - Number(a.online)),
);
const views = computed(() => props.report.events.filter((e) => e.target === "view"));
const clicks = computed(() => props.report.events.filter((e) => e.target !== "view"));
const ranking = computed(() => clicks.value.filter((e) => !area.value || e.page === area.value));
watch(query, () => (limit.value = 15));
watch(area, () => (clickLimit.value = 15));
function name(p) {
  return p.name || "旅人" + p.id.slice(-5).toUpperCase();
}
function sum(rows) {
  return rows.reduce((a, b) => a + b.hits, 0);
}
const totals = computed(() => [
  ["页面浏览", sum(views.value)],
  ["功能点击", sum(clicks.value)],
  ["漫游玩家", props.report.players.length],
  ["进入庭院", props.report.players.reduce((n, p) => n + p.visits, 0)],
]);
const date = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
</script>
<template>
  <div class="insights">
    <div class="range">
      <div>
        <button
          v-for="n in [1, 7, 30, 90]"
          :key="n"
          :aria-pressed="report.days === n"
          :disabled="busy"
          @click="$emit('refresh', n)"
        >
          {{ n === 1 ? "今天" : "近" + n + "天" }}
        </button>
      </div>
      <button :disabled="busy" @click="$emit('refresh', report.days)">刷新数据</button>
    </div>
    <div class="numbers">
      <div v-for="[key, n] of totals" :key="key">
        <small>{{ key }}</small
        ><b>{{ n.toLocaleString() }}</b>
      </div>
    </div>
    <GardenTrails ref="paths" :report="report" :request="request" />
    <div class="split">
      <section>
        <header>
          <h2>
            漫游玩家 <em>{{ report.players.filter((p) => p.online).length }} 在线</em>
          </h2>
          <input v-model="query" placeholder="搜索昵称或 ID" aria-label="搜索玩家" />
        </header>
        <table>
          <thead>
            <tr>
              <th>昵称 / ID</th>
              <th>进入次数</th>
              <th>最近活动</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in players.slice(0, limit)" :key="p.id">
              <td>
                <button
                  class="trace"
                  :aria-label="'查看 ' + name(p) + ' 的访问路径'"
                  @click="paths.findPlayer(p.id)"
                >
                  {{ name(p) }} ↗
                </button>
                <em v-if="p.online">在线</em><code>{{ p.id }}</code>
              </td>
              <td>{{ p.visits }}</td>
              <td>{{ date.format(p.last) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!players.length">{{ query ? "没有匹配的玩家" : "暂无漫游记录" }}</p>
        <button v-if="players.length > limit" @click="limit += 30">显示更多</button>
      </section>
      <section>
        <header>
          <h2>点击排行</h2>
          <select v-model="area" aria-label="按来源筛选">
            <option value="">全部来源</option>
            <option v-for="(label, key) in pages" :key="key" :value="key">{{ label }}</option>
          </select>
        </header>
        <div
          class="rank"
          v-for="e of ranking.slice(0, clickLimit)"
          :key="e.page + ':' + e.target + ':' + e.label"
        >
          <span
            >{{ e.label }} <small>来自{{ pages[e.page] }}</small></span
          ><b>{{ e.hits }}</b>
          <i :style="{ width: (100 * e.hits) / ranking[0].hits + '%' }"></i>
        </div>
        <p v-if="!ranking.length">暂无点击记录</p>
        <button v-if="ranking.length > clickLimit" @click="clickLimit += 30">显示更多</button>
      </section>
    </div>
    <section>
      <header><h2>页面浏览量</h2></header>
      <div class="page-list">
        <span v-for="v in views" :key="v.page"
          >{{ pages[v.page] }} <b>{{ v.hits }}</b></span
        >
      </div>
      <p v-if="!views.length">暂无浏览记录</p>
    </section>
    <p>
      按北京时间统计，汇总和玩家信息保留 90 天。玩家按进入庭院并成功同步角色的 ID 去重，排除
      NPC。同一人的多个 ID 会分别计数。点击按入口汇总，不记录搜索词、密码和聊天内容。
    </p>
  </div>
</template>
<style scoped>
.insights {
  display: grid;
  gap: 16px;
  padding: 20px 0;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.range,
.range div,
header,
.page-list {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.range,
header {
  justify-content: space-between;
}
button,
select,
input {
  background: var(--surface);
  border: 1px solid var(--line);
  padding: 8px 11px;
  border-radius: 9px;
  font: inherit;
  color: var(--text);
}
button[aria-pressed="true"],
button:hover {
  color: var(--accent);
  background: var(--raised);
}
.numbers,
.split {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.numbers div,
section {
  padding: 19px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 15px;
  min-width: 0;
}
.numbers b {
  display: block;
  font: 600 28px/1.2 var(--serif);
  margin-top: 8px;
}
small,
p,
code,
th {
  color: var(--muted);
  font-size: 13px;
  font-weight: 400;
}
p {
  line-height: 1.7;
  margin: 8px 0;
}
.split {
  grid-template-columns: minmax(0, 1.14fr) minmax(0, 1fr);
  align-items: start;
}
h2 {
  font: 600 19px var(--serif);
}
em {
  font: 12px system-ui;
  color: var(--accent);
  margin-left: 4px;
}
input {
  width: 148px;
}
table {
  border-collapse: collapse;
  width: 100%;
  margin: 14px 0;
}
td,
th {
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  text-align: right;
  white-space: nowrap;
}
td:first-child,
th:first-child {
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}
code {
  display: block;
  font-size: 12px;
  letter-spacing: 0.03em;
  margin-top: 4px;
}
.trace {
  border: 0;
  padding: 0;
  color: var(--accent);
  font-weight: 600;
  overflow-wrap: anywhere;
  text-align: left;
}
.rank {
  display: flex;
  gap: 7px;
  justify-content: space-between;
  position: relative;
  border-bottom: 2px solid var(--line);
  margin: 15px 0;
  padding-bottom: 8px;
  overflow-wrap: anywhere;
}
.rank i {
  position: absolute;
  bottom: -2px;
  left: 0;
  height: 2px;
  background: var(--accent);
}
.rank small {
  margin-left: 4px;
}
.page-list {
  margin-top: 14px;
  gap: 14px 24px;
}
.page-list b {
  color: var(--accent);
  margin-left: 5px;
}
@media (max-width: 820px) {
  .split {
    grid-template-columns: minmax(0, 1fr);
  }
  .numbers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  section,
  .numbers div {
    padding: 12px;
  }
  td,
  th {
    font-size: 12px;
  }
  td + td {
    padding-left: 7px;
  }
  .range div {
    gap: 3px;
  }
  .range button {
    padding: 7px;
  }
}
</style>
