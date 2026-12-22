<script setup>
import { computed, nextTick, ref, onMounted, onBeforeUnmount } from "vue";
import { applyLibrary } from "@/library";
import GameParameters from "./GameParameters.vue";
import { gameDefaults } from "../gameSettings.js";
import Icon from "./GardenIcon.vue";

import Glyph from "./Glyph.vue";
import { icons } from "../catalog.js";
import GardenHandbook from "./GardenHandbook.vue";
import GardenStats from "./GardenStats.vue";
const kinds = {
  services: ["青柠服务"],
  web: ["常用网址", "网站名称", "网址", "https://"],
  books: ["书籍", "书名", "作者", "作者姓名"],
  movies: ["影视", "片名", "年份与导演", "年份 · 导演"],
};
const category = ref("services"),
  expanded = ref(""),
  stats = ref(null),
  days = ref(7),
  username = ref(""),
  password = ref(""),
  authenticated = ref(false),
  draft = ref(null),
  busy = ref(false),
  dirty = ref(false),
  notice = ref(""),
  error = ref("");
const confirmDiscard = ref(null);
let pending = "";
async function request(path, method = "GET", payload = {}) {
  const r = await fetch("/api/garden/" + path, {
    method,
    cache: "no-store",
    ...(method === "GET"
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("管理服务暂时不可用");
  const data = await r.json();
  if (r.status === 401) authenticated.value = false;
  if (!r.ok) throw Error(data.error || "请求失败，请重试");
  return data;
}
async function action(fn) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    await fn();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
    password.value = "";
  }
}
async function login(initial = false) {
  await action(async () => {
    const state = initial
      ? await request("session")
      : await request("login", "POST", { username: username.value, password: password.value });
    authenticated.value = state.authenticated;
    if (authenticated.value && !dirty.value) draft.value = await request("manage");
  });
}
const isGame = computed(() => category.value === "game");
const isService = computed(() => category.value === "services");
const rows = computed(() => draft.value?.[category.value] || []);
const groups = computed(() => [
  ...new Set([
    "推荐应用",
    "管理入口",
    "其他服务",
    ...(draft.value?.services || []).map((s) => s.group).filter(Boolean),
  ]),
]);
const linkedOff = (item) =>
  item.parent &&
  draft.value.services.some((parent) => parent.id === item.parent && !parent.visible);
const visible = (item, k = category.value) =>
  k === "services" ? item.visible && !linkedOff(item) : item[2] !== false;
function toggle(item) {
  if (isService.value) item.visible = !item.visible;
  else item[2] = !visible(item);
  changed();
}
function showStats(range = days.value) {
  action(async () => {
    const data = await request("stats?days=" + range);
    days.value = range;
    stats.value = data;
    category.value = "stats";
  });
}
function changed() {
  dirty.value = true;
  notice.value = "";
  error.value = "";
}
function edit(i, offset) {
  const rows = draft.value[category.value];
  if (offset === null) {
    const [removed] = rows.splice(i, 1);
    if (isService.value)
      for (const entry of rows)
        if (entry.parent === removed.id) {
          delete entry.parent;
          entry.visible = false;
        }
  } else if (offset === 0) {
    if (isService.value) {
      const id = crypto.randomUUID();
      expanded.value = id;
      rows.push({
        id,
        name: "",
        url: "",
        group: "其他服务",
        description: "",
        icon: "link",
        visible: true,
        home: true,
      });
    } else rows.push(["", ""]);
    nextTick(() => {
      const input = document.querySelector(".manager .entry:last-child input:not([type=checkbox])");
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ block: "center" });
    });
  } else [rows[i], rows[i + offset]] = [rows[i + offset], rows[i]];
  changed();
}
function save() {
  action(async () => {
    const data = await request("library", "PUT", draft.value);
    applyLibrary(data);
    draft.value = structuredClone(data);
    dirty.value = false;
    notice.value = isGame.value
      ? "游戏参数已保存，刷新首页后进入游戏生效。"
      : "已保存，首页、搜索和目录已同步更新。";
  });
}
function discard(next) {
  if (dirty.value) {
    pending = next;
    confirmDiscard.value.showModal();
  } else proceed(next);
}
function proceed(next) {
  confirmDiscard.value?.close();
  action(async () => {
    if (next === "logout") {
      await request("logout", "POST");
      authenticated.value = false;
      draft.value = null;
      stats.value = null;
      category.value = "services";
    } else draft.value = await request("manage");
    dirty.value = false;
  });
}
function preventLoss(e) {
  if (dirty.value) {
    e.preventDefault();
    e.returnValue = "";
  }
}
onMounted(() => {
  login(true);
  window.addEventListener("beforeunload", preventLoss);
});
onBeforeUnmount(() => window.removeEventListener("beforeunload", preventLoss));
defineExpose({ dirty });
</script>
<template>
  <section class="manager">
    <header>
      <h1 id="page-heading" tabindex="-1">站点管理</h1>
      <a href="#/about">返回关于</a>
      <button v-if="authenticated" :disabled="busy" @click="discard('logout')">退出登录</button>
    </header>
    <form v-if="!authenticated" class="sign-in" @submit.prevent="login()">
      <Icon name="Leaf" :size="32" />
      <h2>青柠平台</h2>
      <p>管理服务、收藏和游戏参数，查看玩家与访问统计。</p>
      <label
        >账号<input
          type="text"
          autocomplete="username"
          maxlength="64"
          :disabled="busy"
          required
          v-model.trim="username"
      /></label>
      <label
        >密码<input
          type="password"
          :disabled="busy"
          maxlength="128"
          autocomplete="current-password"
          required
          v-model="password"
      /></label>
      <button class="primary" :disabled="busy">登录</button>
    </form>
    <template v-else-if="draft">
      <nav>
        <button
          v-for="(labels, k) in kinds"
          :key="k"
          :aria-pressed="category === k"
          :disabled="busy"
          @click="
            category = k;
            error = '';
            notice = '';
          "
        >
          {{ labels[0] }}&emsp;{{ draft[k].filter((item) => visible(item, k)).length }}/{{
            draft[k].length
          }}
        </button>
        <button
          class="report-link"
          :disabled="busy"
          :aria-pressed="isGame"
          @click="
            category = 'game';
            notice = '';
            error = '';
          "
        >
          游戏参数
        </button>
        <button :disabled="busy" :aria-pressed="category === 'stats'" @click="showStats()">
          访问统计
        </button>
        <button
          :disabled="busy"
          :aria-pressed="category === 'handbook'"
          @click="
            category = 'handbook';
            notice = '';
            error = '';
          "
        >
          开发手册
        </button>
      </nav>
      <GardenHandbook v-if="category === 'handbook'" :request="request" />
      <GardenStats
        v-else-if="category === 'stats' && stats"
        :report="stats"
        :request="request"
        :busy="busy"
        @refresh="showStats"
      />
      <template v-else>
        <p v-if="isGame">对所有玩家生效。保存后，玩家刷新首页再进入游戏即可应用。</p>
        <p v-else>
          {{
            isService
              ? "展示的服务会出现在目录和搜索中。勾选「首页」可加入快捷入口。"
              : "每类前 3 条公开内容会展示在首页。"
          }}
          更改后点击「保存更改」发布。
        </p>
        <form @submit.prevent="save">
          <GameParameters
            v-if="isGame"
            v-model="draft.game"
            :disabled="busy"
            @update:model-value="changed"
          />
          <fieldset v-else :disabled="busy">
            <datalist id="sections"><option v-for="g in groups" :value="g" :key="g" /></datalist>
            <div
              v-for="(item, i) in rows"
              :key="item.id || category + i"
              class="entry"
              :class="{ service: isService, hiddenrow: !visible(item) }"
            >
              <span>{{ i + 1 }}</span>
              <template v-if="isService">
                <button
                  type="button"
                  class="summary"
                  :aria-expanded="expanded === item.id"
                  @click="expanded = expanded === item.id ? '' : item.id"
                >
                  <Glyph :name="item.icon" /><span
                    >{{ item.name || "新服务"
                    }}<small>{{ item.group }} · {{ item.url || "填写地址" }}</small></span
                  >
                </button>
                <label class="homecheck"
                  ><input type="checkbox" v-model="item.home" @change="changed" />首页</label
                >
              </template>
              <template v-else>
                <input
                  v-model="item[0]"
                  :aria-label="kinds[category][1]"
                  :placeholder="kinds[category][1]"
                  maxlength="64"
                  required
                  @input="changed"
                />
                <input
                  v-model="item[1]"
                  :aria-label="kinds[category][2]"
                  :placeholder="kinds[category][3]"
                  :type="category === 'web' ? 'url' : 'text'"
                  :maxlength="category === 'web' ? 1024 : 160"
                  required
                  @input="changed"
                />
              </template>
              <div class="operations">
                <button
                  type="button"
                  class="visibility"
                  :disabled="isService && !!linkedOff(item)"
                  :title="
                    isService && linkedOff(item)
                      ? '请先展示关联应用'
                      : visible(item)
                        ? '点击隐藏'
                        : '点击展示'
                  "
                  :aria-pressed="visible(item)"
                  @click="toggle(item)"
                >
                  {{ visible(item) ? "展示" : "隐藏" }}
                </button>
                <button
                  v-if="isService"
                  type="button"
                  @click="expanded = expanded === item.id ? '' : item.id"
                >
                  {{ expanded === item.id ? "收起" : "编辑" }}
                </button>
                <button type="button" :disabled="!i" @click="edit(i, -1)">上移</button>
                <button
                  type="button"
                  :disabled="i === draft[category].length - 1"
                  @click="edit(i, 1)"
                >
                  下移
                </button>
                <button type="button" @click="edit(i, null)">删除</button>
              </div>
              <section
                v-if="isService && expanded === item.id"
                class="fields"
                @input="changed"
                @change="changed"
              >
                <label
                  >服务名称<input
                    required
                    maxlength="40"
                    v-model.trim="item.name"
                    placeholder="例如 青柠云盘"
                /></label>
                <label class="wide"
                  >访问地址<input
                    required
                    type="url"
                    maxlength="1024"
                    v-model.trim="item.url"
                    placeholder="官网、下载或管理地址"
                /></label>
                <label
                  >分组<input
                    list="sections"
                    maxlength="24"
                    required
                    v-model.trim="item.group"
                    placeholder="选择或填写分组"
                /></label>
                <label
                  >图标<select v-model="item.icon">
                    <option v-for="(name, key) in icons" :key="key" :value="key">{{ name }}</option>
                  </select></label
                >
                <label
                  >首页简称<input
                    maxlength="14"
                    v-model.trim="item.shortName"
                    placeholder="默认使用服务名称"
                /></label>
                <label class="full"
                  >服务简介<input
                    maxlength="160"
                    v-model.trim="item.description"
                    placeholder="简短说明服务用途"
                /></label>
                <template v-if="item.group === '推荐应用'">
                  <label>分类<input maxlength="32" v-model.trim="item.category" /></label>
                  <label
                    >按钮文字<input
                      maxlength="24"
                      placeholder="访问服务"
                      v-model.trim="item.action"
                  /></label>
                  <label
                    >下载版本<input
                      maxlength="48"
                      v-model.trim="item.version"
                      placeholder="非下载链接留空"
                  /></label>
                </template>
                <small v-if="item.parent" class="full"
                  >此入口随所属应用一起隐藏，应用展示时可独立控制。</small
                >
              </section>
            </div>
          </fieldset>
          <footer>
            <button
              v-if="isGame"
              type="button"
              :disabled="busy"
              @click="
                draft.game = { ...gameDefaults };
                changed();
              "
            >
              恢复默认
            </button>
            <button
              v-else
              type="button"
              :disabled="busy || draft[category].length >= 200"
              @click="edit(0, 0)"
            >
              ＋ 添加{{
                isService
                  ? "服务"
                  : category === "web"
                    ? "网址"
                    : category === "movies"
                      ? "影视"
                      : "书籍"
              }}
            </button>
            <button type="button" :disabled="busy" @click="discard('reset')">重新加载</button>
            <button class="primary" :disabled="busy || !dirty">保存更改</button>
          </footer>
        </form>
      </template>
    </template>
    <button v-else-if="!busy" @click="login(true)">重试</button>
    <p role="status">{{ notice }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <dialog ref="confirmDiscard" class="garden-settings">
      <section>
        <p>放弃所有未保存的修改？</p>
        <div>
          <button @click="confirmDiscard.close()">继续编辑</button
          ><button @click="proceed(pending)">放弃修改</button>
        </div>
      </section>
    </dialog>
  </section>
</template>
<style scoped lang="scss">
.manager {
  .report-link {
    margin-left: auto;
  }
  .entry.service {
    grid-template-columns: 24px minmax(0, 1fr) 76px auto;
    border-bottom: 1px solid var(--line);
  }
  .entry {
    scroll-margin-bottom: 86px;
  }
  .entry:last-child {
    border-bottom: 0;
  }
  .summary {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
    border: 0;
    text-align: left;
    padding: 4px 0;
  }
  .summary svg {
    width: 21px;
    height: 21px;
    flex: none;
    color: var(--accent);
  }
  .summary span,
  .summary small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: block;
  }
  .summary small {
    color: var(--muted);
    font-size: 12px;
    margin-top: 4px;
  }
  .entry .operations {
    gap: 5px;
  }
  .entry button:not(.summary) {
    padding: 7px 10px;
  }
  .visibility[aria-pressed="true"] {
    color: var(--accent);
    background: var(--raised);
    border-color: currentColor;
  }
  .hiddenrow .summary,
  .hiddenrow > input {
    opacity: 0.58;
  }
  .homecheck {
    display: flex;
    gap: 6px;
    align-items: center;
    cursor: pointer;
  }
  .homecheck input {
    appearance: auto;
    width: 16px;
    height: 16px;
    accent-color: var(--accent);
  }
  .fields {
    grid-column: 2/-1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    padding: 12px 0;
  }
  .fields label,
  .fields small {
    color: var(--muted);
    font-size: 13px;
  }
  .fields input,
  .fields select {
    margin-top: 6px;
  }
  .fields select {
    border: 1px solid var(--line);
    background: var(--bg);
    width: 100%;
    color: var(--text);
    padding: 9px;
    border-radius: 9px;
  }
  .fields .wide {
    grid-column: span 2;
  }
  .fields .full {
    grid-column: 1/-1;
  }
  > p {
    margin: 12px 0;
  }
  fieldset {
    display: grid;
    gap: 2px;
  }
  .entry button:last-child {
    color: var(--accent);
  }
  width: min(100%, 1000px);
  margin: 30px auto;
  font-size: 14px;
  header,
  nav,
  footer,
  .entry > div {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  header {
    margin-bottom: 22px;
  }
  header h1 {
    margin-right: auto;
    font: 700 27px var(--serif);
  }
  nav {
    gap: 4px;
  }
  p {
    color: var(--muted);
    line-height: 1.7;
  }
  p[role] {
    color: var(--accent);
  }
  input,
  button {
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--surface);
    color: var(--text);
    padding: 10px 14px;
    font-size: 14px;
    min-width: 0;
  }
  button:hover,
  button[aria-pressed="true"] {
    background: var(--raised);
    color: var(--accent);
  }
  button.primary {
    color: white;
    background: #a84d2d;
  }
  button:disabled {
    cursor: default;
  }
  input {
    display: block;
    width: 100%;
    background: var(--bg);
  }
  fieldset,
  .sign-in {
    padding: 20px;
    border-radius: 16px;
    margin: 0;
    background: var(--surface);
    border: 0;
    min-width: 0;
  }
  .sign-in {
    max-width: 430px;
    margin: 6vh auto 20px;
    display: grid;
    gap: 16px;
    padding: 32px;
    svg {
      color: var(--accent);
    }
    input {
      margin-top: 8px;
    }
    p {
      margin: 0;
    }
  }
  .entry {
    display: grid;
    align-items: center;
    grid-template-columns: 24px 1fr 1.65fr auto;
    gap: 10px;
    padding: 8px 0;
  }
  footer {
    position: sticky;
    bottom: 0;
    z-index: 2;
    background: var(--bg);
    border-top: 1px solid var(--line);
    padding: 12px 0 max(12px, env(safe-area-inset-bottom));
  }
  footer button:first-child {
    margin-right: auto;
  }
  @media (max-width: 680px) {
    nav {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      button {
        padding: 10px 4px;
      }
      .report-link {
        margin-left: 0;
      }
    }
  }
  @media (max-width: 850px) {
    footer {
      gap: 5px;
    }
    footer button {
      padding: 10px 8px;
    }
    .entry,
    .entry.service {
      grid-template-columns: 20px minmax(0, 1fr);
      .fields {
        grid-template-columns: 1fr;
        grid-column: 1/-1;
      }
      .fields .wide {
        grid-column: auto;
      }
      .operations {
        grid-column: 1/-1;
      }
      .homecheck {
        grid-column: 2;
      }
      button:not(.summary) {
        padding: 7px;
      }

      input + input,
      div {
        grid-column: 2;
      }
      button {
        padding: 8px;
      }
    }
    fieldset {
      padding: 12px;
    }
  }
}
</style>
