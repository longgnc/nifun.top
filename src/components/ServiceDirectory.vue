<script setup>
import Glyph from "@/components/Glyph.vue";
import ServiceArtwork from "@/components/ServiceArtwork.vue";
import { computed } from "vue";
import { apps, groups, management } from "@/library";
const featured = computed(() => apps.value.map((s) => ({ ...s, host: new URL(s.url).host })));
</script>
<template>
  <nav class="service-directory" aria-label="青柠系列服务">
    <a
      v-for="app in featured"
      :key="app.id"
      class="service-card"
      :class="'service-card--' + app.id"
      :href="app.url"
      :data-metric="'service:' + app.id"
      target="_blank"
      rel="noopener noreferrer"
    >
      <ServiceArtwork v-if="['shiji', 'shida', 'chess'].includes(app.id)" :service="app.id" />
      <div class="service-card-top">
        <span class="service-symbol"><Glyph :name="app.icon" /></span
        >{{ app.category || app.group }}
      </div>
      <div class="service-card-copy">
        <h2>{{ app.name }}</h2>
        <p>{{ app.description }}</p>
      </div>
      <div class="service-card-bottom">
        <span>{{ app.version || app.host }}</span
        ><span
          >{{ app.action || "访问服务" }}<Glyph :name="app.version ? 'download' : 'external'"
        /></span>
      </div>
    </a>
    <section v-for="group in groups" :key="group.name" class="service-group">
      <h2>{{ group.name }}</h2>
      <a
        v-for="s in group.items"
        :key="s.id"
        :href="s.url"
        :data-metric="'service:' + s.id"
        target="_blank"
        rel="noopener noreferrer"
      >
        <Glyph :name="s.icon" /><span
          ><strong>{{ s.name }}</strong
          ><small>{{ s.description }}</small></span
        ><Glyph name="external" />
      </a>
    </section>
    <section v-if="management.length" class="service-management">
      <h2><Glyph name="settings" />管理入口</h2>
      <a
        v-for="s in management"
        :key="s.id"
        :href="s.url"
        :data-metric="'service:' + s.id"
        target="_blank"
        rel="noopener noreferrer"
        >{{ s.name }} <Glyph name="external"
      /></a>
    </section>
    <p v-if="!featured.length && !groups.length && !management.length">暂无公开服务</p>
  </nav>
</template>
<style scoped lang="scss">
.service-directory {
  gap: 14px;
  .service-card {
    padding: 18px 22px;
  }
  .service-card-copy {
    padding: 14px 0;
  }
  .service-card-top {
    gap: 10px;
  }
  .service-symbol {
    width: 36px;
    height: 36px;
    border-radius: 10px;
  }
  .service-artwork {
    width: 112px;
    height: 64px;
  }
  .service-card-copy h2 {
    font-size: 22px;
    margin-bottom: 6px;
  }
  .service-card-copy p {
    font-size: 14px;
    line-height: 1.55;
  }
  .service-card-bottom {
    margin-top: auto;
    padding-top: 12px;
  }
  a:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
}
.service-card--shiji {
  --art-color: #e89a7c;
}
.service-card--shida {
  --art-color: #bbcb82;
}
.service-card--chess {
  --art-color: #92c9d7;
}
.day-mode .service-card--shiji {
  --art-color: #b55b35;
}
.day-mode .service-card--shida {
  --art-color: #758833;
}
.day-mode .service-card--chess {
  --art-color: #34748b;
}
.service-group,
.service-management {
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--surface);
  padding: 16px 20px;
  h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 650;
  }
  a {
    display: flex;
    gap: 13px;
    align-items: center;
  }
  a > .glyph:last-child {
    width: 15px;
    color: var(--muted);
  }
  a:hover,
  a:hover > .glyph:last-child {
    color: var(--accent);
  }
}
.service-group {
  h2 {
    margin-bottom: 5px;
  }
  a {
    min-height: 58px;
    padding: 6px 0;
  }
  a + a {
    border-top: 1px solid var(--line);
  }
  a > .glyph:first-child {
    width: 19px;
    color: var(--accent);
  }
  span {
    flex: 1;
  }
  strong,
  small {
    display: block;
  }
  strong {
    font-weight: 600;
    font-size: 14px;
  }
  small {
    font-size: 12px;
    color: var(--muted);
    margin-top: 2px;
  }
}
.service-management {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 32px;
  h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    color: var(--muted);
  }
  h2 .glyph {
    width: 17px;
  }
  a {
    gap: 6px;
    font-size: 14px;
  }
}
@media (min-width: 901px) and (max-height: 800px) {
  .service-directory {
    gap: 10px;
    .service-card {
      padding: 13px 18px;
    }
    .service-card-copy {
      padding: 9px 0;
    }
    .service-card-copy h2 {
      font-size: 20px;
      margin-bottom: 3px;
    }
    .service-card-bottom {
      padding-top: 8px;
    }
  }
  .service-group,
  .service-management {
    padding: 11px 18px;
  }
  .service-group a {
    min-height: 49px;
  }
}
@media (min-width: 901px) and (max-width: 1100px) {
  .service-directory {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    .service-card {
      padding: 15px;
    }
    .service-artwork {
      width: 85px;
      right: 7px;
      top: 3px;
    }
    .service-card-top {
      padding-right: 70px;
    }
  }
}
@media (max-width: 660px) {
  .service-directory {
    grid-template-columns: 1fr;
  }
  .service-management {
    gap: 14px;
    justify-content: space-between;
    h2 {
      width: 100%;
    }
    a {
      font-size: 13px;
      gap: 3px;
    }
  }
}
</style>
