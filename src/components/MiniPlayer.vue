<script setup>
import { ref } from "vue";
import Icon from "./GardenIcon.vue";
defineProps({
  song: Object,
  songs: Array,
  playing: Boolean,
  time: Number,
  duration: Number,
  volume: Number,
  status: String,
  index: Number,
  mode: String,
});
defineEmits(["toggle", "seek", "next", "previous", "volume", "select", "mode"]);
const volumeOpen = ref(false);
const list = ref(null);
</script>
<template>
  <section
    class="garden-card garden-music"
    @keydown.esc="volumeOpen = false"
    @focusout="
      (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) volumeOpen = false;
      }
    "
  >
    <a href="#/music" class="garden-heading"
      ><Icon name="Headphones" :size="20" />音乐<Icon name="ArrowUpRight"
    /></a>
    <slot />
    <div class="song">
      <img src="@/assets/garden/vinyl.webp" alt="" />
      <div>
        <strong :title="song.name">{{ song.name || "暂无歌曲" }}</strong
        ><span>{{ song.artist }}</span
        ><a v-if="status" role="status" href="#/music/online">无法播放，切换在线</a>
      </div>
    </div>
    <input
      class="timeline"
      type="range"
      min="0"
      max="1"
      step="0.001"
      :value="duration ? time / duration : 0"
      :style="{ '--played': (duration ? (time / duration) * 100 : 0) + '%' }"
      aria-label="播放进度"
      @input="$emit('seek', Number($event.target.value))"
    />
    <div class="player-row">
      <button aria-label="音量" :aria-expanded="volumeOpen" @click="volumeOpen = !volumeOpen">
        <Icon :name="volume ? 'Volume2' : 'VolumeX'" :size="17" />
      </button>
      <input
        v-if="volumeOpen"
        type="range"
        class="volume"
        aria-label="调整音量"
        min="0"
        max="1"
        step="0.01"
        :value="volume"
        @input="$emit('volume', Number($event.target.value))"
      />
      <button aria-label="上一首" @click="$emit('previous')">
        <Icon name="SkipBack" solid :size="17" />
      </button>
      <button
        :aria-label="playing ? '暂停音乐' : '播放音乐'"
        class="garden-play"
        @click="$emit('toggle')"
      >
        <Icon :name="playing ? 'Pause' : 'Play'" solid :size="17" />
      </button>
      <button aria-label="下一首" @click="$emit('next')">
        <Icon name="SkipForward" solid :size="17" />
      </button>
      <button aria-label="播放列表" @click="list.showModal()"><Icon name="ListMusic" /></button>
    </div>
    <dialog
      ref="list"
      class="garden-settings playlist"
      @click.self="list.close()"
      aria-label="本地歌单"
    >
      <section>
        <header>本地歌单<button @click="list.close()">关闭</button></header>
        <button
          v-for="(track, i) in songs"
          :key="i"
          :aria-current="index === i"
          @click="
            $emit('select', i);
            list.close();
          "
        >
          {{ track.name }} · {{ track.artist }}
        </button>
      </section>
    </dialog>
  </section>
</template>
