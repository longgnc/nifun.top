export const categoryTitles = { web: "网址收藏", books: "我的书架", movies: "我的片单" };
export const icons = {
  link: "链接",
  network: "网络",
  book: "书籍",
  cloud: "云盘",
  image: "相册",
  film: "视频",
  mic: "麦克风",
  send: "发送",
  terminal: "终端",
  settings: "设置",
  swap: "互传",
  radar: "雷达",
  diary: "日记",
  pot: "菜谱",
  cards: "棋牌",
  download: "下载",
  game: "游戏",
  clock: "时钟",
};
export function published(all) {
  const services = all.services.filter(
    (s) =>
      s.visible !== false &&
      (!s.parent || all.services.some((a) => a.id === s.parent && a.visible !== false)),
  );
  const data = { services, game: all.game, version: all.version };
  for (const k in categoryTitles)
    data[k] = all[k].filter((row) => row[2] !== false).map((row) => row.slice(0, 2));
  return data;
}
