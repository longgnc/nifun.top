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
  songPlay: "播放音乐",
  songPause: "暂停音乐",
  prevSong: "上一首",
  nextSong: "下一首",
  queue: "播放列表",
  pickSong: "切换歌曲",
  musicMode: "切换播放模式",
  playerOpen: "展开播放器",
  playerClose: "收起播放器",
  changeBackground: "切换音乐背景",
  npcOn: "启用 NPC",
  npcOff: "停用 NPC",
  npcSelf: "NPC 仅自己可见",
  npcAll: "NPC 全局可见",
  closeSettings: "关闭设置",
  weather: "城市天气",
  autoCity: "自动识别城市",
  chooseCity: "选择天气城市",
  weatherSearch: "搜索城市",
  deviceCity: "设备定位",
  play: "开始专注",
  pause: "暂停专注",
  restart: "重置专注",
  motion: "切换动态效果",
  closeSearch: "关闭搜索",
  mapLocate: "定位自己",
  mapFollow: "跟随玩家",
  mapZoom: "放大地图",
  mapOut: "缩小地图",
  mapFull: "查看全图",
  closeDetail: "关闭收藏详情",
  mapClose: "关闭地图",
  tourStop: "退出导演",
  saveNpc: "保存漫游设置",
  "role:kun": "切换角色 · 坤哥",
  "role:queen": "切换角色 · 冰雪女王",
  "role:anna": "切换角色 · 安娜",
  "role:cart": "切换角色 · 卡提希娅",
  "role:wukong": "切换角色 · 孙悟空",
  "role:riko": "切换角色 · 梨子",
  "role:yu": "切换角色 · 玉玲珑",
  "role:tang": "切换角色 · 沈绯衣",
  "role:cord": "切换角色 · 柯黛莉娅",
  "role:keqing": "切换角色 · 刻晴",
  "dragon:cloud": "选择白龙",
  "dragon:mystic": "选择魔龙",
  ...Object.fromEntries(
    "飞瀑潭 云上观澜 山海全景 灯市 栖云寺 青瓷巷 归帆浦 花见坂 望海阁 枫桥街 金芒台 秋原 枫门 流丹林 碧水峡 天隙 云海 舞道大会 云阙远眺"
      .split(" ")
      .map((name, i) => ["spot:" + i, "游览 · " + name]),
  ),
};
let visit, locating;
function post(payload) {
  fetch("/api/garden/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
    credentials: "omit",
    referrerPolicy: "origin",
  }).catch(() => {});
}
// sessionStorage is cloned by "duplicate tab". Only resume it on an actual reload.
export function journeyId() {
  const now = Date.now();
  if (!visit && performance.getEntriesByType("navigation")[0]?.type === "reload") {
    try {
      const v = JSON.parse(sessionStorage.getItem("garden-visit"));
      if (
        v &&
        /^[a-f0-9]{32}$/.test(v.id) &&
        Number.isSafeInteger(v.seq) &&
        Number.isFinite(v.last)
      )
        visit = v;
    } catch {
      /* private mode */
    }
  }
  if (!visit || now - visit.last > 1800000 || now < visit.last) {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    visit = { id, seq: 0, last: now };
  }
  return visit.id;
}
export function track(page, target = "view", detail = "") {
  if (!Object.hasOwn(pages, page) || !target) return;
  const journey = journeyId();
  visit.last = Date.now();
  const route = page + "/" + detail;
  post({
    page,
    target,
    journey,
    seq: ++visit.seq,
    at: visit.last,
    detail: Object.hasOwn(actions, route) ? route : "",
  });
  try {
    sessionStorage.setItem("garden-visit", JSON.stringify(visit));
  } catch {
    /* in memory only */
  }
  if (locating !== journey) {
    locating = journey;
    import("./api/index.js")
      .then((api) => api.networkLocation())
      .then(({ city }) => post({ journey, city, target: "location" }))
      .catch(() => {
        if (locating === journey) locating = null;
      });
  }
}
export function trackControl(event, page) {
  const el = event.target.closest("a,button,select");
  if (
    !el ||
    el.disabled ||
    el.closest(".manager,.world-dock form,.lines,.identity:not(.preferences),.sign-in") ||
    (event.type === "change") !== el.matches("select")
  )
    return;
  let target = el.dataset.metric;
  if (el.matches(".change-rider")) target = "role:" + el.value;
  if (el.matches("[aria-label=坐骑]")) target = "dragon:" + el.value;
  if (el.matches(".visit-spot")) target = el.value === "tour" ? "tour" : "spot:" + el.value;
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
      [".preferences [role=switch][aria-checked=true]", "npcOff"],
      [".preferences [role=switch]", "npcOn"],
      [".preferences .visibility button:first-child", "npcSelf"],
      [".preferences .visibility button:last-child", "npcAll"],
      ["[aria-label=关闭设置]", "closeSettings"],
      [".listening-room [aria-label=播放]", "songPlay"],
      [".listening-room [aria-label=暂停]", "songPause"],
      ["[aria-label=上一首]", "prevSong"],
      ["[aria-label=下一首]", "nextSong"],
      ["[aria-label=展开播放器]", "playerOpen"],
      ["[aria-label=收起播放器]", "playerClose"],
      ["[aria-label=随机切换背景]", "changeBackground"],
      [".mode-button", "musicMode"],
      ["button[aria-label=播放列表]", "queue"],
      [".room-queue button", "pickSong"],
      [".weather", "weather"],
      [".weather-settings .result", "chooseCity"],
      [".weather-settings form", "weatherSearch"],
      ["[aria-label=开始专注]", "play"],
      [".focus-controls [aria-label=暂停]", "pause"],
      [".focus-controls [aria-label=重置]", "restart"],
      [".garden-settings [role=switch]", "motion"],
      ["[aria-label=关闭搜索]", "closeSearch"],
      [".preferences .save", "saveNpc"],
      ['.director[aria-pressed="true"]', "tourStop"],
      [".into-valley", "roam"],
      [".garden-controls .find", "search"],
      [".garden-controls [aria-haspopup]", "settings"],
      [".garden-controls button", "theme"],
      [".motto", "quote"],
      [".radar,.atlas-btn", "map"],
      ["[aria-label=定位自己]", "mapLocate"],
      ["[aria-label=关闭地图]", "mapClose"],
      ["[aria-label=放大地图]", "mapZoom"],
      ["[aria-label=缩小地图]", "mapOut"],
      [".expanse .pin", "mapFollow"],
      [".expanse footer button", "mapFull"],
      [".detail-close", "closeDetail"],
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
