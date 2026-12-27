# 开发与验收

使用 Node 24，按根目录 README 启动。设计编辑器另见 astro-site/src/dev/design-editor/README.md。旧文档迁移命令涉及写入，不属于安装流程。

## 配置与发布

从根目录 .env.example 了解可用变量。按需在本机 .env 配置，脚本 scripts/sync-public-config.ps1 会重写 js/lib/runtime-config.js，运行前后检查差异。浏览器仅使用站点路径、SUPABASE_URL、SUPABASE_ANON_KEY 和公开函数参数。服务角色、模型密钥和管理员凭据只放在相应的服务端环境。测试用模拟数据，不要求生产账号。

.github/workflows/pages.yml 用 npm ci 和 SITE_BASE=/Zoey-site/ 构建并上传 dist。不要把根目录或 .env 一起发布。推送 main 和手动触发都有部署效果。Supabase 配置、函数和数据库有独立发布流程。

## 本地回归

在 astro-site 中安装依赖后执行。浏览器测试使用系统 Chrome，可通过 BROWSER_CHANNEL 设置已安装的兼容通道。端口 4852、4853、4861 应空闲。

```powershell
npm test
npm run check
$env:SITE_BASE='/Zoey-site/'
npm run build
npm run check:dist
npm run test:browser
npm run test:browser -- --perf
node tests/cache.mjs
Remove-Item Env:SITE_BASE
npm run test:browser -- --dev
```

- check:dist 核对 HTML href/src、CSS URL、静态相对 JS 模块和敏感文件名。动态生成的地址仍需浏览器覆盖。
- test:browser 使用空白会话，拦截外网，仅允许本地 GET，注入固定日期、合成记录与静音音频。检查 test-results/preview 的截图、计算样式、资源和错误。对比前先保留旧结果。--interactions 只跑交互且会重写 results.json。--dev 运行根路径烟测。
- 在 astro-site 下运行 `node tests/compare.mjs 旧截图目录` 比较 PNG 像素与有非零尺寸的关键元素样式。缺图或有变化返回非零，新增图单列。逐一复核动画、封面选图和有意修复，不自动接受差异。
- cache.mjs 用禁用 JS 的独立上下文测静态子资源，阻断外部 HTTPS。页面文档、API 和 CDN 不计入。正式速度应另在获准环境测试。
- 检查真实登录、草稿、上传、排序、发布、下架、空数据及失败重试时用隔离项目。未验证权限不要运行旧 SQL 或生产写入。

## 数据库资料

schema.sql 和 policies.sql 属于基础快照。以实际迁移记录为准，先读画册 PRECHECK、VERIFY 与迁移文件。不要在已迁移环境重放基础策略、REMOTE_SETUP、调试或历史修复脚本。复核父画册及子作品可见性、单图兼容、私有媒体路径、背景音乐匿名只读和管理员写入。不要改写已发布 migration。
