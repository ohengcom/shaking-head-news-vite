# Shaking Head News · 摇头新闻（Cloudflare Workers · Desktop Neck Lab v2）

面向桌面固定显示器的 **3 分钟（190 秒）循证颈眼微休息实验室**（Cloudflare Free Plan 高承载架构）：固定显示器外框不动，由中英双语 Web Speech 语音引导、视觉锚点与 **4 套真人棚拍生物力学示范动画**（左右缓转头、坐姿收下巴、肩胛骨后收下沉、左右耳向肩侧屈）引导慢转头、深层颈肌激活与 **±45° 侧倾阅读**（可随时在设置中调节 `10°–45°` 或切回 `0° 水平读`，移动转场中始终隐藏正文、停稳后再静态呈现每日 60s / BBC Top Stories 简报），收尾以 **20 秒真离屏远眺 + 零资源 Web Audio 提示音** 形成护眼闭环，底部常驻可自证的 **全程零摄像头隐私护盾**。

- 线上实例：<https://sn.oheng.com>
- 当前版本：`2027.1.3`（Desktop Neck Lab v2）

> **免责声明**：本应用基于 Mayo Clinic、Cleveland Clinic、NHS、AOA、OSHA、Cochrane 与 JOSPT 等公开权威健康指南提供日常办公微休息参考，非医疗器械，不构成医疗诊断或治疗建议。系统开启“减少动态效果（prefers-reduced-motion）”时自动关闭平滑位移与倾斜；如有疼痛、手麻或头晕请立即按 `Esc` 停止并参阅 `/guide` 红旗警示。

## 为什么这套架构能在 Cloudflare Free Plan 服务更多人

- **静态页面与资源 0 Worker 请求（免费不限量）**：[cloudflare.config.ts](./cloudflare.config.ts) 中 `assets.runWorkerFirst` 仅匹配 `["/api/*"]`，`/`、`/guide`、`/about` 及所有 JS/CSS/字体/图标全部由 Workers Static Assets 直接边缘分发，**零 Worker 请求消耗**。
- **零登录、零数据库、零广告包袱**：移除旧版 Better Auth、Durable Objects、KV 用户存储、Pro 开关与 AdSense，彻底消除每次首屏 `/api/auth/get-session` 消耗，全部个人偏好与无焦虑本机体感记录存于浏览器 `localStorage`。
- **三级缓存把 `/api/brief` 压到每用户每日 ≤ 1 次 Worker 请求**：
  1. 浏览器 `localStorage` 缓存（中文 60s 按上海自然日 / 6h 有效；英文 BBC/NPR 30 分钟有效）——重复打开、全屏切换、全天多轮微休息均为 **0 次 Worker 请求**；
  2. 浏览器 HTTP 缓存（`public, max-age=900, s-maxage=1800, stale-while-revalidate=3600`）；
  3. Cloudflare Edge Cache API（基于真实请求域名）+ Isolate 内存缓存（含 1 小时陈旧兜底，无跨请求共享活跃 I/O Promise）。
- **自托管 `60s` Service Binding**：中文 60s 简报优先走同账号内部 `SIXTY_S_API` Service Binding（零公网 TLS/DNS 延迟），异常时自动静默回退 `jsDelivr` / `GitHub Raw` 静态镜像；英文简报经严格 HTTPS SSRF 校验拉取 BBC Top Stories RSS 并静默回退 NPR Top News RSS。
- **预估免费容量**：100,000 次/天 Workers Free Plan 配额可稳定服务约 **8–10 万日活用户（DAU）**，完全无需绑卡。

## 核心体验与主要路由

- `/`：Desktop Neck Lab v2 `100dvh` 暖纸感全视口无滚动画布（单条极简顶栏 + 双语语音引导 + 4 阶段真人棚拍示范动画 + `±45°` 四条简报侧倾卡片 + 全宽零摄像头隐私核验页脚 + 懒加载设置/简报/隐私弹窗 + `F` 一键真全屏 + `Space` 开始/暂停 + `Esc` 立即回正 + 暖纸感 Document PiP 桌面微休小窗）
- `/guide`：中英双语《科学放松指南 / The Science Behind》（4 原则、4 禁忌、5 红旗、OSHA/AOA 工位自检、7 动作详解与 20 篇严格 HTTPS 官方文献）
- `/about`：关于与三云架构对比（Vercel / Cloudflare / Google Cloud）
- `GET /api/brief?lang=zh|en[&refresh=1]`：双语简报接口（`CF-Connecting-IP` 6次/60s 刷新限流 + 30s 冷却）
- `GET /api/healthz`：健康检查接口

## 本地开发与验证

```bash
npm ci
npm run dev            # 启动 Vite + @cloudflare/vite-plugin v2 本地开发（端口 3001）
npm run check          # lint + type-check + 单元测试 + workerd Worker 测试 + 生产构建
npm run lint:unused    # Knip 死代码与未用依赖扫描
npm run deploy:dry-run # 验证 .cloudflare/output 预构建部署产物（无需登录）
npm run deploy         # 通过 cf CLI 部署到 Cloudflare Workers
```

更多架构与部署细节见 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) 与 [docs/CLOUDFLARE_DEPLOYMENT.md](./docs/CLOUDFLARE_DEPLOYMENT.md)。

## License

MPL-2.0（热榜/60s 解析思路参考 MIT 协议开源项目 [vikiboss/60s](https://github.com/vikiboss/60s)）。
