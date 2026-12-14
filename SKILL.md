---
name: virtual-lipstick-tryon-atelier
description: >
  全本地、跨平台（Windows 桌面 .exe + 手机端 PWA/Capacitor）全脸 5 大彩妆品类（口红/腮红/眼影/眉妆/底妆）
  拟真物理光学试妆应用（Atelier Lip），含全球多国官方直采与多数据源融合的 8,944 色号数据库与竖向选色/滑杆工作台。
---

# Atelier Lip & Wardrobe · 全脸拟真彩妆与 3D 全身试衣引擎指南（v5）

## 1. 全球多国官网与全品类色号库（8,944 色号 / 5 大彩妆品类）

`scripts/fetch-assets.mjs` 融合全球可访问官方站点（美/加/澳/日/英）、全系专柜校色库（`curated-shades.mjs`、`curated-cosmetics.mjs`）及公开美妆数据集，输出五大品类数据库：

| 彩妆品类 | 文件 | 色号数量 | 品牌数 | 主要官方与开源数据源 |
| :--- | :--- | :--- | :--- | :--- |
| **口红唇釉** | `src/data/lipsticks.json` | **3,821** | **70** | MAC CA/AU/JP、Bobbi Brown US/UK/JP、Estée Lauder CA/JP、Too Faced、兰蔻 72 色全线、Armani 76 色、Dior 283 色、YSL 152 色、Ovilia、Open-CIELAB、MakeupAPI |
| **腮红修容** | `src/data/blushes.json` | **591** | **44** | MAC CA、Bobbi Brown US、Estée Lauder CA、NARS、Dior、Rare Beauty、倩碧、3CE、毛戈平、橘朵、MakeupAPI (`blush`+`bronzer`) |
| **眼影眼线** | `src/data/eyeshadows.json` | **1,072** | **46** | MAC CA、Bobbi Brown US、Estée Lauder CA、Tom Ford、CT、Chanel、Dior、Urban Decay、3CE、Rom&nd、花知晓、MakeupAPI (`eyeshadow`+`eyeliner`) |
| **眉形眉粉** | `src/data/brows.json` | **172** | **13** | 植村秀砍刀眉笔、ABH、Benefit、KATE、资生堂、MAC CA、Bobbi Brown US、Estée Lauder CA、MakeupAPI (`eyebrow`) |
| **底妆粉底** | `src/data/foundations.json` | **3,288** | **69** | 雅诗兰黛 DW、Armani、兰蔻、YSL、Dior、NARS、CPB、毛戈平、MAC/BB/EL 官方全色阶、Sephora+Ulta `allShades.csv`、MakeupAPI |

---

## 2. 全脸五层物理光学着色流水线

`FaceMaskGenerator.ts` 与 `LipstickWebGLRenderer.ts` 在单次 GPU 着色 Pass 中按真实化妆顺序叠加渲染五层妆容：

1. **底妆（Foundation）**：对低频图像均匀化肤色与柔滑瑕疵，同时回注 58%–96% 真实高频毛孔与相机微噪点，杜绝“磨皮假面感”。
2. **腮红修容（Blush / Contour）**：支持 **苹果肌 / 氛围斜扫微醺 / 晒伤鼻梁** 三种高斯空间分布，采用减法吸收 + 软光着色保留肌肤纹理与细闪光泽。
3. **眼影（Eyeshadow）**：基于上眼睑月牙解剖区域（支持 **日常消肿 / 深邃烟熏 / 眼尾拉长**），严格剔除眼球多边形保证眼白虹膜 100% 干净，保留眼褶阴影并支持珠光碎钻。
4. **眉妆（Brow）**：结合像素毛发暗度权重（`skinY - pxY`）与仅压暗不泛白的 CIELAB 着色，还原根根分明毛流感。
5. **口红唇釉（Optical Lip Shader v2）**：场景曝光定标 + 唇缝深暗环境光遮蔽 + Kubelka-Munk 双层融合 + 6 大质地（哑光/丝绒/缎光/水光/清透/细闪）+ 嘴角水平渐隐。

---

## 3. 全身 9 部位试衣与 3D 360° 旋转工作台（v5）

新增独立「全身穿搭 & 3D」工作室模块，与全脸彩妆共用顶栏一键切换：

- **9 大试穿部位分层叠加**：`socks (z=15)` → `pants (z=25)` → `shoes (z=30)` → `top (z=40)` → `belt (z=55)` → `outerwear (z=65)` → `scarf (z=80)` → `glasses (z=85)` → `hat (z=90)`。
- **本地骨骼分割与贴合引擎**（`PoseAnalyzer.ts`、`GarmentCutout.ts`、`Garment2DRenderer.ts`）：
  - MediaPipe `PoseLandmarker`（33 个 2D/3D 骨骼点 + 全身前景人物分割掩膜）；
  - CIELAB 边缘泛洪自动抠图（支持灵敏度滑杆与透明底图自适应）；
  - 上衣/外套多条带收腰变形、双腿（髋→膝→踝）独立骨骼对齐裤型、鞋袜脚踝朝向对齐、轮廓柔和裁剪及场景环境光/阴影迁移；
  - 支持直接上传图片、`Ctrl+V` 剪贴板粘贴、以及通过 `/api/extract-garment`（Vite 中间件 & Electron `app://` 协议内置）从公开官网/商品链接安全提取商品主图（遇到登录或人机验证墙不绕过，提示用户粘贴图片）。
- **Three.js 3D 360° 旋转舞台**（`TryOn3DStage.tsx`）：按用户骨骼比例构建参数化 3D 人台与面部投影，将 9 部位服饰贴合至 3D 几何体，支持鼠标 360° 自由拖拽、`0°/90°/180°/270°` 视角跳转、自动旋转、灯光棚切换及一键导出 4 视角 Lookbook 拼图；并预留可选 `AiTryOnClient.ts` 接口支持外接 Gemini / OpenAI 图像精修。

---

## 4. 手机端非对称加密卡密与发卡平台（`license-server/`）

为手机版新增防破解、防篡改、一卡一用卡密授权系统与独立发卡后台：

- **非对称加密架构**：服务端 [crypto.mjs](license-server/crypto.mjs) 生成并私藏 `Ed25519` 私钥与加盐 `HMAC-SHA256` Pepper；客户端 [licensePublicKey.ts](src/config/licensePublicKey.ts) 仅包含 32 字节 Ed25519 公钥（经 [sync-key.mjs](license-server/sync-key.mjs) 同步），反编译安装包无法伪造卡密或编写算号器。
- **一卡一用与限时档位**：[db.mjs](license-server/db.mjs) 通过 `node:sqlite` WAL + `BEGIN IMMEDIATE` 事务保证单张卡密绝对仅可兑换一次，并绑定设备码与服务端 UTC 到期时间（周卡 7 天 / 月卡 30 天 / 季卡 90 天 / 年卡 365 天 / 永久卡 / 自定义天数）；客户端 [LicenseClient.ts](src/engine/license/LicenseClient.ts) 通过 `tweetnacl` 校验签名与单调时钟防回调，配合定期联网吊销检查。
- **发卡与管理后台**：运行 `npm run license:server` 启动发卡服务（默认端口 `8787`，管理页面 [admin.html](license-server/admin.html)），支持管理员登录、批量生成卡密、导出 CSV、吊销封禁、延期续费、审批解绑换机与安全审计日志。

---

## 5. 跨平台 App 打包命令

- **更新全球色号与模型资源**：`npm run setup:assets`
- **运行单元测试与生产构建**：`npm test && npm run build`
- **Windows 桌面独立软件（`.exe`）**：`npm run electron:build` → `dist-electron/Atelier-Lip-1.0.0-Portable.exe`
- **Android 原生工程同步**：`npm run cap:sync` → `android/`
