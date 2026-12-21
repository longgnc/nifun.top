<script setup>
import { ref, onBeforeUnmount, onMounted } from "vue";
const props = defineProps({ duration: Number, running: Boolean });
const emit = defineEmits(["apply"]);
const controls = ref(null),
  full = ref(false);
const minutes = ref(Math.floor(props.duration / 60)),
  seconds = ref(props.duration % 60);
let stage;
function set(value) {
  minutes.value = Math.floor(value / 60);
  seconds.value = value % 60;
  emit("apply", value);
}
function display(active) {
  full.value = active;
  stage.classList.toggle("immersive", active);
}
async function toggle() {
  if (full.value) {
    display(false);
    if (document.fullscreenElement === stage) await document.exitFullscreen();
  } else {
    display(true);
    try {
      await stage.requestFullscreen?.();
    } catch {
      /* in-page fallback */
    }
  }
}
function sync() {
  display(document.fullscreenElement === stage);
}
function escape(e) {
  if (full.value && e.key === "Escape") toggle();
}
onMounted(() => {
  stage = controls.value.closest(".focus-stage");
  document.addEventListener("fullscreenchange", sync);
  window.addEventListener("keydown", escape);
});
onBeforeUnmount(() => {
  if (full.value) toggle();
  document.removeEventListener("fullscreenchange", sync);
  window.removeEventListener("keydown", escape);
});
</script>
<template>
  <div ref="controls" class="duration-controls">
    <div>
      <button
        v-for="m in [5, 15, 25, 45]"
        :key="m"
        :aria-pressed="duration === m * 60"
        :disabled="running"
        @click="set(m * 60)"
      >
        {{ m }} 分
      </button>
      <button @click="toggle">{{ full ? "退出全屏" : "全屏" }}</button>
    </div>
    <form @submit.prevent="set(minutes * 60 + seconds)">
      <label
        ><input
          type="number"
          required
          min="0"
          max="99"
          v-model.number="minutes"
          :disabled="running"
        />
        分</label
      >
      <label
        ><input
          type="number"
          required
          min="0"
          max="59"
          v-model.number="seconds"
          :disabled="running"
        />
        秒</label
      >
      <button :disabled="running || !(minutes * 60 + seconds > 0)" type="submit">
        {{ running ? "暂停后设置" : "设置时长" }}
      </button>
    </form>
  </div>
</template>
<style lang="scss">
.inner-page .focus-stage.immersive {
  position: fixed;
  inset: 0;
  z-index: 10000;
  min-height: 0;
  background: var(--bg);
  color: var(--text);
  overflow: auto;
  justify-content: safe center;
  > strong {
    font-size: clamp(70px, min(25vw, 32vh), 310px);
    letter-spacing: -0.05em;
  }
}
html:has(.immersive, .roam-window.expanded) {
  overflow: hidden;
}
.duration-controls {
  margin: -14px 0 24px;
  font-size: 14px;
  line-height: 1.4;
  > div,
  form {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  form {
    margin-top: 12px;
  }
  label {
    color: var(--muted);
  }
  button,
  input {
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    padding: 6px 9px;
    color: var(--text);
    font-size: 14px;
  }
  input {
    width: 62px;
    text-align: center;
  }
  button[aria-pressed="true"],
  button:enabled:hover {
    color: var(--accent);
    border-color: currentColor;
  }
  :disabled {
    opacity: 0.6;
    cursor: default;
  }
}
</style>
