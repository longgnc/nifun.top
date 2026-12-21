import { services, shortcuts, groups, management } from "../src/assets/qingningServices.js";
import { icons } from "../src/catalog.js";
export const seeds = [...new Set([...shortcuts, ...services])]
  .map((s) => ({
    ...Object.fromEntries(Object.entries(s).filter(([key]) => key !== "admin")),
    group: groups.find((g) => g.items.includes(s))?.name || "推荐应用",
    home: shortcuts.includes(s),
    visible: true,
  }))
  .concat(
    management.map((s) => ({
      ...s,
      parent: s.id.slice(0, -6),
      home: false,
      visible: true,
      group: "管理入口",
    })),
  );
function invalid(reason) {
  throw Object.assign(Error(reason), { status: 400 });
}
export function address(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    invalid("请输入完整网址");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.href.length > 1024
  )
    invalid("请填写不含登录信息的 HTTP 或 HTTPS 网址");
  return url.href;
}
export function validateServices(input) {
  if (!Array.isArray(input) || input.length > 200) invalid("服务最多 200 项");
  const ids = new Set();
  return input.map((row) => {
    if (!row || typeof row.id !== "string" || !/^[a-z0-9-]{1,60}$/.test(row.id) || ids.has(row.id))
      invalid("服务标识重复或无效");
    ids.add(row.id);
    const item = { id: row.id };
    for (const [k, n] of Object.entries({
      name: 40,
      url: 1024,
      description: 160,
      group: 24,
      shortName: 14,
      category: 32,
      action: 24,
      version: 48,
    })) {
      const value = row[k] ?? "";
      if (typeof value !== "string" || value.length > n || /\p{Cc}/u.test(value))
        invalid("请检查服务名称、网址和描述长度");
      if (value.trim()) item[k] = value.trim();
    }
    if (!item.name || !item.group || !item.url) invalid("请填写服务名称、分组和网址");
    item.url = address(item.url);
    if (
      typeof row.visible !== "boolean" ||
      typeof row.home !== "boolean" ||
      typeof row.icon !== "string" ||
      !Object.hasOwn(icons, row.icon)
    )
      invalid("服务展示设置无效");
    const parent = seeds.find((s) => s.id === item.id)?.parent;
    if (parent && input.some((s) => s?.id === parent)) item.parent = parent;
    return { ...item, home: row.home, visible: row.visible, icon: row.icon };
  });
}
