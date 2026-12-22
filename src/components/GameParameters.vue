<script setup>
import { computed } from "vue";
import { gameDefaults } from "../gameSettings.js";

const props = defineProps({ modelValue: Object, disabled: Boolean });
const emit = defineEmits(["update:modelValue"]);
const current = computed(() => props.modelValue ?? gameDefaults);
const groups = [
  {
    key: "fullscreen",
    title: "进入游戏",
    options: [
      ["page", "网页全屏", "铺满当前网页，保留浏览器标签栏和地址栏。"],
      ["screen", "显示器全屏", "隐藏浏览器界面。设备不支持或拒绝全屏时，自动使用网页全屏。"],
    ],
  },
  {
    key: "lighting",
    title: "昼夜模式",
    options: [
      ["theme", "跟随主题", "浅色主题为白天，深色主题为夜晚。"],
      ["day", "固定白天", "庭院保持白昼，不受网页主题影响。"],
      ["night", "固定夜晚", "庭院保持夜色，点亮沿街灯笼。"],
      ["cycle", "自动轮转", "按服务器时间同步天色，所有玩家共享日出与日落。"],
    ],
  },
  {
    key: "stageCamera",
    title: "舞台运镜",
    options: [
      [true, "自动运镜", "跟跳时，Showtime 会切入舞台镜头。移动鼠标可接管视角。"],
      [false, "玩家控制", "保留舞台灯光和花瓣特效，全程由玩家控制视角。"],
    ],
  },
];
function select(key, value) {
  const next = { ...current.value, [key]: value };
  if (key === "lighting" && value !== "cycle") {
    for (const [k, min, max] of [
      ["cycleMinutes", 2, 1440],
      ["dayPercent", 20, 80],
    ]) {
      if (!Number.isInteger(next[k]) || next[k] < min || next[k] > max) next[k] = gameDefaults[k];
    }
  }
  emit("update:modelValue", next);
}
</script>

<template>
  <fieldset class="game-parameters" :disabled="disabled" aria-label="游戏参数">
    <div v-for="group in groups" :key="group.key" class="parameter">
      <h2 :id="'game-' + group.key">{{ group.title }}</h2>
      <div>
        <div class="options" role="group" :aria-labelledby="'game-' + group.key">
          <button
            v-for="[value, label] in group.options"
            :key="String(value)"
            type="button"
            :aria-pressed="current[group.key] === value"
            @click="select(group.key, value)"
          >
            {{ label }}
          </button>
        </div>
        <p>{{ group.options.find(([value]) => current[group.key] === value)?.[2] }}</p>
        <div v-if="group.key === 'lighting' && current.lighting === 'cycle'" class="cycle-inputs">
          <label
            >一昼夜
            <input
              type="number"
              required
              min="2"
              max="1440"
              :value="current.cycleMinutes"
              @input="select('cycleMinutes', $event.target.valueAsNumber)"
            />
            分钟
            <small>2–1440</small>
          </label>
          <label
            >白天占比
            <input
              type="number"
              required
              min="20"
              max="80"
              :value="current.dayPercent"
              @input="select('dayPercent', $event.target.valueAsNumber)"
            />
            %
            <small>20–80</small>
          </label>
        </div>
      </div>
    </div>
  </fieldset>
</template>

<style scoped lang="scss">
.game-parameters {
  padding: 4px 24px;
  .parameter {
    display: grid;
    grid-template-columns: 16% 1fr;
    padding: 22px 0;
    gap: 12px;
    & + .parameter {
      border-top: 1px solid var(--line);
    }
  }
  h2 {
    margin: 0;
    font-weight: 600;
    font-size: 15px;
    line-height: 40px;
  }
  p,
  small {
    color: var(--muted);
    font-size: 13px;
  }
  p {
    margin: 8px 0 0;
    line-height: 1.6;
  }
  .options {
    display: inline-flex;
    flex-wrap: wrap;
    border-radius: 11px;
    background: var(--bg);
    padding: 4px;
    gap: 3px;
  }
  button {
    min-height: 34px;
    padding: 6px 18px;
    background: transparent;
    border: 1px solid transparent;
    color: var(--text);
    border-radius: 8px;
    font-size: 14px;
    &:hover {
      color: var(--accent);
    }
    &[aria-pressed="true"] {
      color: var(--accent);
      background: var(--surface);
      border-color: var(--line);
      box-shadow: 0 1px 3px #4a260c0d;
      font-weight: 600;
    }
  }
  .cycle-inputs,
  label {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .cycle-inputs {
    gap: 12px 32px;
    margin-top: 16px;
  }
  input {
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 8px 10px;
    color: var(--text);
    width: 86px;
    font-size: 14px;
  }
  @media (max-width: 680px) {
    padding: 0 14px;
    .parameter {
      grid-template-columns: 1fr;
      padding: 16px 0;
      gap: 8px;
    }
    h2 {
      line-height: 1.5;
    }
    .options {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }
    button {
      padding: 8px 3px;
    }
  }
}
</style>
