export const fixedMount = Object.freeze({
  kun: "phoenix",
  queen: "frost",
  anna: "lion",
  cart: "wolf",
  wukong: "nimbus",
});
export const mountTitle = {
  phoenix: "幸运神鸟 · 凤凰",
  frost: "霜牙苍狼",
  lion: "金毛狮王",
  wolf: "苍狼",
  nimbus: "筋斗云",
};
export const isGroundRider = (id) =>
  Object.hasOwn(fixedMount, id) && !["wukong", "kun"].includes(id);
export const additions = {
  kun: "坤哥",
  queen: "冰雪女王",
  anna: "安娜",
  cart: "卡提希娅",
  wukong: "孙悟空",
};
