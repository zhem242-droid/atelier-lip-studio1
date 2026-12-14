# Atelier Studio · Cloudflare Workers + D1 免费发卡后端

本目录 (`license-worker/`) 是 `license-server/` 的 **Cloudflare Workers + D1 无服务器版**，零服务器运维成本，适合作为手机端 APK 与电脑版的永久公网发卡授权中心：

- **免费额度**：Cloudflare Workers Free 每日 10 万次请求、D1 SQLite 免费库、全球边缘节点与免费 HTTPS 域名。
- **密钥 100% 兼容**：直接复用本机 `license-server/data/keys/` 的同一对 **Ed25519 私钥/公钥**（指纹 `43830FCE147DF060`），老手机包和新 APK 都能无缝验签。
- **全功能支持**：涵盖 `5分钟`、`1小时`、`7天`、`30天`、`90天`、`365天`、`永久卡`、`自定义天数` 全部档位，支持单卡严格一次核销、实时吊销、续期、解绑换机、审计日志与管理员后台 `/admin`。

---

## 一键部署步骤（约 2 分钟）

1. 打开 PowerShell，进入本目录并运行一键脚本：
   ```powershell
   cd f:\号\口红试色\license-worker
   .\deploy.ps1
   ```
2. 按提示在自动弹出的浏览器中登录并授权 **Cloudflare**（若还没有账号可免费注册一个，无需绑定信用卡即可使用 Workers + D1 免费版）。
3. 当脚本提示输入 `ADMIN_PASSWORD` 时，设置一个不少于 6 位的后台管理密码（以后登录 `https://你的域名/admin` 用账号 `admin` + 这个密码）。
4. 部署完成后脚本会自动打印：
   - 发卡管理后台：`https://atelier-license-worker.<你的子域>.workers.dev/admin`
   - 客户端 API 地址：`https://atelier-license-worker.<你的子域>.workers.dev/api/v1`

---

## 国内手机 5G 使用提示（自定义域名建议）

- Cloudflare 默认分配的 `*.workers.dev` 在部分国内移动/电信/联通 5G 网络下可能会出现间歇性阻断或较慢。
- 如果你有任意自己的域名（哪怕几十元/年的 `.xyz`/`.top` 托管在 Cloudflare DNS 免费版下），只需要在 **Cloudflare Dashboard → Workers & Pages → `atelier-license-worker` → Settings → Domains & Routes → Add Custom Domain** 绑定你自己的子域名（例如 `api.你的域名.com`），即可获得国内手机 5G 秒开的永久 HTTPS 固定接口地址。

---

## 打包正式版 APK

部署拿到最终固定域名后，把 `https://你的域名` 发给我，我会立即把它连同 `VITE_HIDE_SERVER_CONFIG=true`（隐藏服务器地址输入框防篡改）打包进新的正式版 Android APK。
