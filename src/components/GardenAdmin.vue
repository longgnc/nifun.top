<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";
import { applyLibrary } from "@/library";
import Icon from "./GardenIcon.vue";

const kinds = {
  web: ["常用网址", "网站名称", "网址", "https://"],
  books: ["书籍", "书名", "作者", "作者姓名"],
  movies: ["影视", "片名", "年份与导演", "年份 · 导演"],
};
const category = ref("web"),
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
    if (authenticated.value && !dirty.value) draft.value = await request("library");
  });
}
function changed() {
  dirty.value = true;
  notice.value = "";
  error.value = "";
}
function edit(i, offset) {
  const rows = draft.value[category.value];
  if (offset === null) rows.splice(i, 1);
  else if (offset === 0) rows.push(["", ""]);
  else [rows[i], rows[i + offset]] = [rows[i + offset], rows[i]];
  changed();
}
function save() {
  action(async () => {
    const data = await request("library", "PUT", draft.value);
    applyLibrary(data);
    draft.value = structuredClone(data);
    dirty.value = false;
    notice.value = "已保存，首页和收藏已同步更新。";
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
    } else draft.value = await request("library");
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
      <h2>管理收藏</h2>
      <p>登录后可修改首页展示的网址、书籍和影视。</p>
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
          @click="category = k"
        >
          {{ labels[0] }}&emsp;{{ draft[k].length }}
        </button>
      </nav>
      <p>每类前 3 条会展示在首页。调整顺序或删除后，点击「保存更改」统一发布。</p>
      <form @submit.prevent="save">
        <fieldset :disabled="busy">
          <div v-for="(item, i) in draft[category]" :key="category + i" class="entry">
            <span>{{ i + 1 }}</span>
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
            <div>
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
          </div>
        </fieldset>
        <footer>
          <button
            type="button"
            :disabled="busy || draft[category].length >= 200"
            @click="edit(0, 0)"
          >
            ＋ 添加{{ category === "web" ? "网址" : category === "movies" ? "影视" : "书籍" }}
          </button>
          <button type="button" :disabled="busy" @click="discard('reset')">重新加载</button>
          <button class="primary" :disabled="busy || !dirty">保存更改</button>
        </footer>
      </form>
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
    padding: 18px 0 10px;
  }
  footer button:first-child {
    margin-right: auto;
  }
  @media (max-width: 850px) {
    .entry {
      grid-template-columns: 20px 1fr;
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
