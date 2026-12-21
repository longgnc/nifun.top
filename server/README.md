# 庭院书房管理服务

服务使用 Node.js 24 内置的 node:sqlite。管理入口在关于页。不要把数据库、管理密钥或密钥摘要放进前端、Git 或静态站目录。

## 本地运行

在仓库外建立仅当前账号可以访问的数据目录，设置环境变量 `GARDEN_DATA` 指向它，另设 `GARDEN_ORIGIN` 为实际前端地址，例如 `http://127.0.0.1:3000`。以下命令仅在首次配置时使用。它将生成 32 字节随机密钥，把摘要写入数据目录，并在私有终端显示一次登录密钥。请保存到密码管理器。

```sh
node --input-type=module -e "import {randomBytes,createHash} from 'node:crypto';import {writeFileSync} from 'node:fs';import {join} from 'node:path';const k=randomBytes(32).toString('base64url');writeFileSync(join(process.env.GARDEN_DATA,'admin.sha256'),createHash('sha256').update(k).digest('hex'),{flag:'wx',mode:0o600});console.log(k)"
node server/index.mjs
```

另一个终端运行 `npm run dev`，使用与 GARDEN_ORIGIN 一致的地址访问。Vite 将 /api/garden/ 转发到回环地址的 17836 端口。首次启动从 src/assets/publicCollections.js 初始化三类收藏。以后保留 SQLite 内容。登录后可统一保存各个标签页的改动。并发编辑时若版本冲突，先复制需要保留的修改再重新加载。

## 生产运行

本目录的 systemd 和 Nginx 示例适用于当前本机隧道架构。前端 dist、server/index.mjs、package.json 和 src/assets/publicCollections.js 放在同一版目录下，current 软链接指向该版本。服务通过 LoadCredential 读取摘要，使用受保护的 StateDirectory 存放 garden.sqlite。更换管理密钥时以新密钥的 SHA-256 十六进制摘要替换凭据文件并重启服务。服务重启会清空会话。备份收藏可使用 SQLite 在线备份或在停止写入后备份数据库。

Nginx 为主域名增加独立路由，音乐和旧资源沿用原服务。原隧道配置中的 `.nifun.top` 同时包含主域名和子域名。独立主域名启用时，原规则只匹配 `*.nifun.top`。变更前后执行 nginx -t 并核对主站、子域名、/api/garden/library 与音乐分段请求。

公网直连 443 与隧道 19080 是两个入口。直连配置仅在主站的 HTTPS server 块内引入 `nifun-garden-https.inc`，其他端口不变。回退时也要移除该 include，参考 /opt/nifun-garden/original-https.conf。不要用备份覆盖后续对其他服务的修改。

回退到之前的静态主站时，停用独立站点配置，将隧道配置的 server_name 从 `*.nifun.top` 恢复为 `.nifun.top`，两处同时检查完再重载 Nginx。初次切换前的文件备份在 /opt/nifun-garden/original-tunnel.conf。保留数据目录。旧的静态 Docker 镜像本身不包含管理服务。
