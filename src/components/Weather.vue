<template>
  <button
    type="button"
    class="weather"
    @click="open"
    :title="(live?.source || '自选城市') + ' · 点击更改定位'"
  >
    <template v-if="live"
      ><span>{{ live.city }}</span
      ><span>{{ live.weather }}</span
      ><span>{{ live.temperature }}℃</span
      ><span class="sm-hidden" v-if="live.winddirection"
        >{{ live.winddirection.replace(/风$/, "") }}风 {{ live.windpower }} 级</span
      ></template
    >
    <span v-else>{{ loading ? "正在获取天气…" : "选择城市查看天气" }}</span>
  </button>
  <dialog
    ref="panel"
    class="garden-settings weather-settings"
    aria-label="城市天气"
    @click.self="panel.close()"
  >
    <section>
      <header>
        <strong>城市天气</strong><button @click="panel.close()" aria-label="关闭天气设置">×</button>
      </header>
      <p>
        {{
          live
            ? [live.city, live.weather, live.temperature + "℃", live.source || "自选城市"].join(
                " · ",
              )
            : "可按网络估算城市，也可以手动选择。"
        }}
      </p>
      <div>
        <button data-metric="autoCity" @click="refresh(null, false, true)">自动识别</button
        ><button data-metric="deviceCity" @click="refresh(null, true, true)" :disabled="!supported">
          使用设备定位
        </button>
      </div>
      <small
        >网络代理可能影响城市识别。设备定位仅向
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>
        和
        <a href="https://www.bigdatacloud.com/" target="_blank" rel="noopener noreferrer"
          >BigDataCloud</a
        >
        提供保留两位小数的经纬度。</small
      >
      <form @submit.prevent="search">
        <input
          v-model.trim="term"
          placeholder="输入城市名"
          aria-label="城市名"
          required
          maxlength="60"
        /><button>搜索</button>
      </form>
      <p role="status" v-if="message">{{ message }}</p>
      <button
        type="button"
        class="result"
        v-for="place in results"
        :key="place.id"
        @click="refresh(place, false, true)"
      >
        {{ [place.name, place.admin1, place.country].filter(Boolean).join(" · ") }}
      </button>
    </section>
  </dialog>
</template>
<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";
import { cityWeather, findCities } from "@/api";
const key = "garden-weather-city",
  supported = !!navigator.geolocation;
const panel = ref(),
  loading = ref(true),
  live = ref(),
  term = ref(""),
  results = ref([]),
  message = ref("");
let current = null,
  seq = 0,
  timer;
function open() {
  panel.value.showModal();
}
async function refresh(place, ask = false, save = false) {
  const id = ++seq;
  loading.value = true;
  if (save) message.value = "正在获取天气…";
  try {
    const data = await cityWeather(place, ask);
    if (id !== seq) return;
    live.value = data;
    current = place;
    if (save) {
      try {
        if (place) localStorage.setItem(key, JSON.stringify(place));
        else localStorage.removeItem(key);
      } catch {
        /* private window */
      }
      message.value = "";
      panel.value.close();
    }
  } catch (err) {
    if (id === seq) message.value = ask ? err.message : "暂时无法获取天气，请重试或选择城市。";
  } finally {
    if (id === seq) loading.value = false;
  }
}
async function search() {
  if (!term.value) return;
  const id = ++seq;
  results.value = [];
  message.value = "查询中…";
  try {
    const list = await findCities(term.value);
    if (id === seq) {
      results.value = list;
      message.value = list.length ? "" : "没有找到对应的城市";
    }
  } catch {
    if (id === seq) message.value = "查询失败，请稍后重试";
  } finally {
    if (id === seq) loading.value = false;
  }
}
onMounted(() => {
  try {
    current = JSON.parse(localStorage.getItem(key));
  } catch {
    /* ignore invalid preference */
  }
  refresh(current);
  timer = setInterval(() => {
    if (!document.hidden && !panel.value.open) refresh(current);
  }, 900000);
});
onBeforeUnmount(() => {
  seq++;
  clearInterval(timer);
});
</script>
<style scoped>
.weather {
  padding: 0;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
  font: inherit;
}
.weather-settings {
  max-height: 80dvh;
  overflow: auto;
}
.weather-settings section {
  display: grid;
  gap: 14px;
  text-align: left;
}
.weather-settings header,
.weather-settings div,
.weather-settings form {
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: space-between;
}
.weather-settings a {
  color: inherit;
  text-decoration: underline;
}
.weather-settings small {
  line-height: 1.65;
  opacity: 0.78;
}
.weather-settings button,
.weather-settings input {
  color: inherit;
  font: inherit;
  border: 1px solid #97785d59;
  padding: 8px 11px;
  border-radius: 8px;
  background: transparent;
}
.weather-settings button:hover {
  background: #ac713822;
}
.weather-settings input {
  flex: 1;
  min-width: 0;
}
.weather-settings .result {
  text-align: left;
}
</style>
