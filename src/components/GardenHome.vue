<script setup>
import { computed, ref } from "vue";
import Icon from "./GardenIcon.vue";
import Weather from "./Weather.vue";
import GardenWorld from "./GardenWorld.vue";
import Player from "@/views/Box/sub/Music.vue";
import Glyph from "./Glyph.vue";
import { library, shortcuts } from "@/library";
defineProps({
  now: Date,
  clock: String,
  author: String,
  icp: String,
  focusTime: String,
  remaining: Number,
  duration: Number,
  light: Boolean,
  motion: Boolean,
  running: Boolean,
  games: Array,
  tools: Array,
  quote: String,
  quoteFrom: String,
  loading: Boolean,
});
defineEmits(["toggle", "reset", "refresh"]);
const tabs = { books: "书籍", movies: "影视", web: "网址" };
const tab = ref("books");
const featured = computed(() => library[tab.value].seeds.slice(0, 3));
const toolIcons = ["Calculator", "ArrowLeftRight", "Globe", "Terminal"];
const saying = ref(null);
</script>
<template>
  <div class="garden">
    <div class="garden-top">
      <section class="garden-scene">
        <GardenWorld :light="light" :motion="motion" />
        <h1 id="page-heading" tabindex="-1">你好，这里是{{ author }}。</h1>
        <button class="motto" @click="saying.showModal()" title="打开每日一言">
          保持好奇，慢慢积累。
        </button>
        <a href="#/time" title="时光胶囊" class="garden-clock">{{ clock }}</a>
        <div class="garden-weather"><Icon name="CloudSun" :size="22" /><Weather /></div>
        <dialog
          ref="saying"
          class="garden-settings"
          aria-label="每日一言"
          @click.self="saying.close()"
        >
          <section>
            <header>每日一言<button @click="saying.close()">关闭</button></header>
            <p>{{ quote }}</p>
            <div>
              {{ quoteFrom }}<button :disabled="loading" @click="$emit('refresh')">换一句</button>
            </div>
          </section>
        </dialog>
      </section>
      <section class="garden-card shelf">
        <header>
          <a :href="'#/collection/' + tab"><Icon name="LibraryBig" :size="20" />我的收藏</a>
          <div class="shelf-tabs">
            <button
              v-for="(t, key) in tabs"
              :key="key"
              :aria-pressed="tab === key"
              :data-metric="'collection/' + key"
              @click="tab = key"
            >
              {{ t }}
            </button>
          </div>
          <a :href="'#/collection/' + tab" aria-label="全部收藏"><Icon name="ArrowUpRight" /></a>
        </header>
        <div class="garden-books">
          <a
            v-for="([name, detail], i) in featured"
            :key="tab + i"
            :data-metric="tab + ':' + i"
            :href="'#/collection/' + tab + '/' + i"
            :title="name + ' · ' + detail"
          >
            <div class="cover" :class="[tab, 'art-' + i]">
              <strong :class="{ short: name.length <= 2 }">{{ name }}</strong>
            </div>
            <span>{{ detail }}</span></a
          >
          <p v-if="!featured.length">暂无公开收藏</p>
        </div>
      </section>
    </div>
    <div class="garden-middle">
      <section class="garden-card garden-tools">
        <a href="#/tools" class="garden-heading"
          ><Icon name="BriefcaseBusiness" :size="20" />工具台<Icon name="ArrowUpRight"
        /></a>
        <div class="tool-links">
          <a v-for="(item, i) in tools" :key="item.id" :href="'#/tools/' + item.id">
            <i><Icon :name="toolIcons[i]" :size="17" /></i>{{ item.name
            }}<Icon name="ChevronRight" :size="15"
          /></a>
        </div>
      </section>
      <section class="garden-card garden-focus">
        <a href="#/focus" class="garden-heading"
          ><Icon name="Timer" :size="20" />专注计时<Icon name="ArrowUpRight"
        /></a>
        <div class="garden-dial">
          <svg viewBox="0 0 132 132" aria-hidden="true">
            <line
              v-for="i in 60"
              :key="i"
              x1="66"
              x2="66"
              y1="0"
              :y2="i % 5 ? 5 : 9"
              :transform="'rotate(' + (i - 1) * 6 + ' 66 66)'"
              stroke="currentColor"
              :opacity="i - 1 >= (remaining * 60) / duration ? 0.15 : i % 5 ? 0.48 : 1"
              :stroke-width="i % 5 ? 1.6 : 2.5"
            /></svg
          >{{ focusTime }}
        </div>
        <div class="focus-controls">
          <button
            class="garden-play"
            :aria-label="running ? '暂停' : '开始专注'"
            @click="$emit('toggle')"
          >
            <Icon :name="running ? 'Pause' : 'Play'" solid :size="16" />
          </button>
          <button aria-label="重置" @click="$emit('reset')">
            <Icon name="RotateCcw" :size="17" />
          </button>
        </div>
      </section>
      <section class="garden-card garden-games">
        <a href="#/games" class="garden-heading"
          ><Icon name="Gamepad2" :size="20" />游戏室<Icon name="ArrowUpRight"
        /></a>
        <a href="#/games" class="console" aria-label="查看全部五款游戏"
          ><img src="@/assets/garden/console.webp" alt=""
        /></a>
        <nav aria-label="常玩游戏">
          <a v-for="game in games.slice(0, 4)" :key="game.id" :href="'#/games/' + game.id">{{
            game.name
          }}</a>
        </nav>
      </section>
      <Player compact />
    </div>
    <section v-if="shortcuts.length" class="garden-card garden-services">
      <a href="#/services" class="garden-heading"
        ><Icon name="Layers" :size="20" />青柠服务<Icon name="ChevronRight" :size="15"
      /></a>
      <nav aria-label="青柠服务">
        <a
          v-for="d in shortcuts"
          :key="d.id"
          :href="d.url"
          :data-metric="'service:' + d.id"
          target="_blank"
          rel="noopener noreferrer"
          :title="d.action ? d.name + ' · ' + d.action : d.description"
          :aria-label="d.action ? d.name + ' · ' + d.action : d.name"
          ><i><Glyph :name="d.icon" /></i
          ><span class="shortcut-title">{{ d.shortName || d.name }}</span
          ><Icon v-if="!d.version" name="ArrowUpRight" /><Glyph v-else name="download"
        /></a>
      </nav>
    </section>
    <footer>
      <a href="#/time"
        >{{ now.getMonth() + 1 }} 月 {{ now.getDate() }} 日&emsp;
        {{ now.toLocaleDateString("zh-CN", { weekday: "long" }) }}</a
      >
      <a v-if="icp" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">{{
        icp
      }}</a>
      <a href="#/about">© {{ now.getFullYear() }}&emsp;{{ author }}&emsp;/&emsp;nifun.top</a>
    </footer>
  </div>
</template>
