# Atelier 发卡授权服务端 · 云端永久部署指南

本目录 (`license-server/`) 为 **零第三方依赖** 的纯 Node.js 服务端（内置 `node:sqlite` + Ed25519 签名），可直接运行于任何安装了 Node.js >= 22.13 或 Docker 的云环境。

---

## 部署前准备：目录文件与密钥选择

需要上传的文件：
- `package.json`
- `server.mjs`
- `crypto.mjs`
- `db.mjs`
- `admin.html`
- `sync-key.mjs`
- `Dockerfile`（容器部署时使用）

关于 **密钥对（`data/keys/`）**：
- **方式 1（沿用本机现有公钥指纹 `43830FCE147DF060`）**：将本机 `license-server/data/keys/` 一起复制到云端持久化数据目录 `DATA_DIR/keys/`，这样云端签发的卡密授权与现已生成的公钥完全一致。
- **方式 2（云端重新生成全新密钥）**：不复制 `data/keys/`，服务端首次启动会自动生成全新的 Ed25519 私钥与管理员密码；部署完成后把你的**永久公网 HTTPS 域名**发给我即可（打包最终 APK 时我会自动拉取并写入新公钥）。

---

## 方案 A（国内 5G 最稳推荐）：阿里云 / 腾讯云轻量应用服务器 + Docker + Caddy 自动 HTTPS

1. 购买一台国内区域（如上海/杭州/北京/广州）或香港的轻量应用服务器，绑定一个已备案/可用的域名（例如 `license.你的域名.com` 解析 A 记录到服务器公网 IP），并在防火墙放行 `80`、`443` 端口。
2. 将 `license-server/` 上传到服务器 `/opt/atelier-license/`，启动容器并将数据库与密钥持久化到宿主机 `/opt/atelier-license/data`：
   ```bash
   cd /opt/atelier-license
   docker build -t atelier-license-server .
   docker run -d --name atelier-license \
     --restart always \
     -p 127.0.0.1:8787:8787 \
     -v /opt/atelier-license/data:/app/data \
     -e ADMIN_PASSWORD="请改成强密码" \
     atelier-license-server
   ```
   *(若不用 Docker，直接在服务器安装 Node.js >= 22.13，设置 `DATA_DIR=/opt/atelier-license/data` 与 `ADMIN_PASSWORD`，用 PM2 或 systemd 启动 `node server.mjs` 即可。)*
3. 配置 Caddy 自动申请并续期 HTTPS 证书（`/etc/caddy/Caddyfile`）：
   ```caddy
   license.你的域名.com {
       reverse_proxy 127.0.0.1:8787
   }
   ```
   重启 Caddy 后即可直接通过以下地址访问：
   - 发卡管理后台：`https://license.你的域名.com/admin`
   - 健康检查接口：`https://license.你的域名.com/api/v1/health`

---

## 方案 B（零运维容器托管）：Sealos / Zeabur / Railway 等 PaaS 平台

1. 在平台创建服务，上传或绑定 `license-server/` 目录（支持直接识别 `Dockerfile`）。
2. 添加环境变量：
   - `PORT=8787`
   - `HOST=0.0.0.0`
   - `DATA_DIR=/app/data`
   - `ADMIN_PASSWORD=请改成强密码`
3. **务必挂载持久化存储卷到 `/app/data`**（否则容器重启后卡密数据库与 Ed25519 私钥会丢失）。
4. 绑定平台分配或自定义的 HTTPS 域名，开放 `8787` 端口映射。

---

## 部署后自检与下一步

1. 在手机 5G 网络下用浏览器访问 `https://你的域名/api/v1/health`，确认返回 HTTP 200 JSON：
   ```json
   {"ok":true,"serverTime":...,"publicKeyFingerprint":"..."}
   ```
2. 访问 `https://你的域名/admin` 使用账号 `admin` 及你设置的 `ADMIN_PASSWORD`（或 `DATA_DIR/initial-admin-password.txt` 中的初始密码）登录确认发卡后台正常。
3. 把 `https://你的域名` 发给我（同时告知是否复制了原 `data/keys/`），我将把该永久 HTTPS 地址与**隐藏服务器配置**参数写入代码，为你重新打包正式分发版 Android APK。
