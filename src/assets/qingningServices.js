// All public links are shared by the home shortcuts, service directory and search.
export const apps = [
  {
    id: "shiji",
    name: "食迹",
    icon: "diary",
    category: "饮食日记",
    description: "记录每一餐，回看自己的饮食日历。",
    url: "https://shiji.nifun.top/",
    action: "访问官网",
    admin: "https://shiji-admin.nifun.top/admin",
  },
  {
    id: "shida",
    name: "食搭",
    icon: "pot",
    category: "食材与菜谱",
    description: "选好家里的食材，看看今天能做什么菜。",
    url: "https://shida.nifun.top/",
    action: "访问官网",
    admin: "https://shida.nifun.top/admin",
  },
  // Published package from https://play-api.nifun.top/client/config.json (apkUrl).
  {
    id: "chess",
    name: "青柠棋牌",
    icon: "cards",
    category: "棋牌娱乐",
    description: "和亲友在线组局，一起打牌。",
    url: "https://play-api.nifun.top/client/apk/qingning-2.1.12-2193c2256511.apk",
    action: "下载安卓 APK",
    version: "2.1.12 · 141.5 MB",
    admin: "https://play-admin.nifun.top/",
  },
];

export const groups = [
  {
    name: "影音与相册",
    items: [
      {
        id: "album",
        name: "青柠相册",
        icon: "image",
        description: "浏览照片和视频，整理相册",
        url: "https://xiangce.nifun.top/",
      },
      {
        id: "video",
        name: "青柠视频",
        icon: "film",
        description: "浏览和播放站内视频",
        url: "https://video.nifun.top/",
      },
      {
        id: "ktv",
        name: "青柠 KTV",
        icon: "mic",
        description: "在线点歌，查看已点曲目",
        url: "https://nifun.top:28088/m/",
      },
    ],
  },
  {
    name: "存储与连接",
    items: [
      {
        id: "drive",
        name: "青柠云盘",
        icon: "cloud",
        description: "跨设备保存和管理文件",
        url: "https://pan.nifun.top/",
      },
      {
        id: "send",
        name: "青柠快传",
        icon: "send",
        description: "用分享链接点对点传文件",
        url: "https://send.nifun.top/",
      },
      {
        id: "p2p",
        name: "青柠设备互传",
        shortName: "设备互传",
        icon: "swap",
        description: "手机与电脑直接互传文件",
        url: "https://p2p.nifun.top/",
      },
      {
        id: "link",
        name: "青柠 Link",
        icon: "link",
        description: "管理订阅，下载安卓客户端",
        url: "https://link.nifun.top/",
      },
    ],
  },
  {
    name: "工作与记录",
    items: [
      {
        id: "workbench",
        name: "青柠工作台",
        icon: "terminal",
        description: "管理项目、知识和工作记录",
        url: "https://workbench.nifun.top/",
      },
      {
        id: "memos",
        name: "青柠备忘",
        icon: "book",
        description: "随手记下想法和待办事项",
        url: "https://nifun.top:5230/",
      },
      {
        id: "radar",
        name: "拾需求",
        icon: "radar",
        description: "查看小红书上的需求线索",
        url: "https://xhs.nifun.top/",
      },
      {
        id: "topology",
        name: "智网矩阵 AI",
        icon: "network",
        description: "分析网络拓扑，导出图表",
        url: "https://topology.nifun.top/",
      },
    ],
  },
];

export const management = apps.map(({ id, name, admin }) => ({
  id: id + "-admin",
  name: name + "管理",
  icon: "settings",
  url: admin,
}));
export const services = [...apps, ...groups.flatMap((g) => g.items)];
export const shortcuts = [
  "shiji",
  "shida",
  "chess",
  "album",
  "ktv",
  "link",
  "drive",
  "send",
  "memos",
  "p2p",
  "video",
  "workbench",
].map((id) => services.find((s) => s.id === id));
