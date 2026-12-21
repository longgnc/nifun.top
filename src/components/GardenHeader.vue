<script setup>
import Icon from "./GardenIcon.vue";
defineProps({ pages: Array, page: String, name: String, light: Boolean });
defineEmits(["settings", "theme", "search"]);
const shortcut = /Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl　K";
</script>
<template>
  <header class="garden-header">
    <div class="garden-bar">
      <a class="garden-name" href="#/home" aria-label="青柠首页"
        ><Icon name="Leaf" :size="27" />{{ name }}</a
      >
      <nav aria-label="主导航">
        <a
          v-for="p in pages"
          :key="p.id"
          :href="'#/' + p.id"
          :aria-current="page === p.id ? 'page' : undefined"
          >{{ p.name }}</a
        >
      </nav>
      <div class="garden-controls">
        <button class="find" aria-label="搜索页面" @click="$emit('search')">
          <Icon name="Search" :size="16" /><span>搜索</span><kbd>{{ shortcut }}</kbd>
        </button>
        <button
          :aria-label="light ? '切换深色' : '切换浅色'"
          :title="light ? '切换深色' : '切换浅色'"
          @click="$emit('theme')"
        >
          <Icon :name="light ? 'Sun' : 'Moon'" :size="19" />
        </button>
        <button
          aria-label="偏好设置"
          title="偏好设置"
          aria-haspopup="dialog"
          @click="$emit('settings')"
        >
          <Icon name="Settings2" />
        </button>
      </div>
    </div>
  </header>
</template>
