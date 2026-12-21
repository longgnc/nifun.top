// Clip names match the glTF action library. Only expose moves present on this rig.
const social = [
  ["Bye", "挥手", "G"],
  ["Cutepose", "俏皮"],
  ["Angpose", "叉腰"],
  ["Cry", "哭泣"],
  ["Idle_A", "休息"],
  ["IdleB", "眺望"],
  ["Damage", "受击"],
  ["DieA", "倒地一"],
  ["DieB", "倒地二"],
];
const shared = [
  ["DanceA", "舞一", "Z"],
  ["DanceB", "舞二", "X"],
  ["Pray", "祈愿", "V"],
  ["Laugh", "欢笑"],
  ["Shy", "害羞"],
  ["Talk", "谈话"],
  ["Yawn", "哈欠"],
  ["SitA", "坐下"],
];
const combat = [
  ["AttackA", "出招一", "J"],
  ["AttackB", "出招二", "K"],
  ["AttackC", "出招三", "L"],
  ["Cast", "吟唱", "R"],
  ...Array.from("ABCDEFGHIJ", (suffix, i) => [
    "Skill" + suffix,
    "技能 " + suffix,
    String((i + 1) % 10),
  ]),
];
const extra = [
  ["Pick", "拾取", "P"],
  ["Collect", "采集"],
  ["Fishing", "垂钓"],
  ["Felling", "伐木"],
  ["Forging", "锻造"],
  ["Mining", "采矿"],
  ["Hunting", "狩猎"],
  ["SitB", "静坐"],
  ["SitC", "起身"],
  ["Enter", "登场"],
  ["Leave", "离场"],
  ["Revive", "复苏"],
  ["DamageB", "受击二"],
  ["JumpB", "跃起"],
  ["JumpC", "落地"],
];
export function movesFor(id) {
  if (id === "riko") return { 互动: social };
  const cord = id === "cord";
  return {
    战技: cord
      ? combat
      : combat.filter(([key]) => ["AttackA", "SkillA", "SkillG", "Cast"].includes(key)),
    互动: [...shared, ...social],
    ...(cord ? { 日常: extra } : {}),
  };
}
export function boundAction(groups, code) {
  const key = /^Key[A-Z]$/.test(code)
    ? code.at(-1)
    : /^(Digit|Numpad)[0-9]$/.test(code)
      ? code.at(-1)
      : null;
  if (key)
    return Object.values(groups)
      .flat()
      .find((row) => row[2] === key)?.[0];
}
export function gait(id, forward, right, running) {
  if (!forward && !right) return "IdleC";
  const clip = running ? "Run" : "Walk";
  if (id === "riko" && !forward) return clip + (right > 0 ? "_R" : "_L");
  return forward < 0 && !running ? "Walk_back" : clip;
}
