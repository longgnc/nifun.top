export const pages = {
  home: "首页",
  games: "游戏",
  tools: "工具",
  music: "音乐",
  collection: "收藏",
  services: "青柠服务",
  about: "关于",
  focus: "专注计时",
  gallery: "壁纸",
  time: "时光胶囊",
  field: "交互光场",
};
export const actions = {
  ...pages,
  "games/2048": "2048",
  "games/gomoku": "五子棋",
  "games/snake": "贪吃蛇",
  "games/minesweeper": "扫雷",
  "games/card": "记忆配对",
  "tools/calculator": "计算器",
  "tools/converter": "单位换算",
  "tools/worldtime": "世界时间",
  "tools/terminal": "终端命令",
  "music/local": "本地音乐",
  "music/online": "在线音乐",
  "collection/web": "常用网址",
  "collection/movies": "影视",
  "collection/books": "书籍",
  "collection/forum": "社区",
  roam: "进入庭院",
  search: "打开搜索",
  theme: "切换主题",
  settings: "偏好设置",
  map: "打开地图",
  npc: "漫游设置",
  musicControl: "音乐控制",
  timer: "专注控制",
  quote: "每日一言",
  outbound: "其他外链",
  tour: "导演模式",
  mount: "切换坐骑",
  visit: "切换地点",
  character: "切换角色",
  gesture: "角色动作",
  quality: "调整画质",
  control: "其他功能按钮",
  alias: "编辑漫游昵称",
  channel: "世界频道",
  reset: "漫游归位",
  exit: "退出庭院",
  sound: "漫游音效",
};
export function track(page, target = "view") {
  if (!Object.hasOwn(pages, page) || !target) return;
  fetch("/api/garden/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, target }),
    keepalive: true,
    credentials: "omit",
    referrerPolicy: "origin",
  }).catch(() => {});
}
export function trackControl(event, page) {
  const el = event.target.closest("a,button,select");
  if (
    !el ||
    el.disabled ||
    el.closest(".manager,.world-dock form,.lines,.identity,.sign-in") ||
    (event.type === "change") !== el.matches("select")
  )
    return;
  let target = el.dataset.metric;
  if (!target && el.matches("a")) {
    const href = el.getAttribute("href") || "";
    if (href.startsWith("#/")) {
      const path = href.slice(2);
      target = Object.hasOwn(actions, path) ? path : path.split("/")[0];
      if (!Object.hasOwn(actions, target)) return;
    } else if (/^https?:/.test(href)) target = "outbound";
  }
  if (!target)
    for (const [selector, code] of [
      [".into-valley", "roam"],
      [".garden-controls .find", "search"],
      [".garden-controls [aria-haspopup]", "settings"],
      [".garden-controls button", "theme"],
      [".motto", "quote"],
      [".radar,.atlas-btn", "map"],
      [".gear", "npc"],
      [".alias", "alias"],
      [".world-dock", "channel"],
      [".garden-audio", "sound"],
      ['[aria-label="漫游控制"] button:last-child', "exit"],
      ['[aria-label="漫游控制"] button', "reset"],
      [".director", "tour"],
      [".change-rider", "character"],
      [".visit-spot", "visit"],
      [".render-mode", "quality"],
      [".change-rider ~ select[aria-label=角色动作]", "gesture"],
      [".mount-toggle,[aria-label=漫游模式]", "mount"],
      [".garden-music", "musicControl"],
      [".focus-controls", "timer"],
    ])
      if (el.closest(selector)) {
        target = code;
        break;
      }
  track(
    page,
    target || (page === "music" ? "musicControl" : page === "focus" ? "timer" : "control"),
  );
}
