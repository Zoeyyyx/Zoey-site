# 运行与发布地图

路径从仓库根算起。下文 app/ 指 astro-site/public/app/，src/ 指 astro-site/src/。源文件列表在 [inventory](evidence/inventory.json)。

## 入口

1. .github/workflows/pages.yml:2–37 配置 main 推送或手动发布，Ubuntu、Node 24、astro-site 内 npm ci，SITE_BASE=/Zoey-site/ 构建，只上传 astro-site/dist。当前远端实际提交与工作流运行状态未验证。
2. astro-site/package.json:5–12 唯一直依赖 Astro 7.5.2，dev/build 先运行 scripts/legacy.mjs，build 最后运行 version-assets.mjs。astro.config.mjs:5–12 静态 file 格式、trailingSlash never、开发根路径 /。legacy.mjs:5–40 校验公开配置、复制 admin、articles、assets、audio、images、css、js。public/app、nav-fonts、.nojekyll 为独立输入，public 下的复制目录不可当作主源。
3. src/pages/index.astro:2–27 → Image、配置 JSON、ZoeyCat、Layout。notes.astro:15–67 → 三视图空容器。gallery.astro:3–43 → 网格容器、AlbumViewer。src/pages/[section].astro:4–20 用 import.meta.glob 读根 writing、post、music、tools.html 的 main、标题、描述、shell → Layout legacy。根 index、notes、gallery.html 不参与这七页生成。
4. src/layouts/Layout.astro:22–36 选择 app/site.css 或 css/style.css，引入 ClientRouter、公开配置、CDN SDK、app/site.js。Header.astro:5 使用 transition:persist。site.js:19–55 按 data-page 加载 home、notes、gallery 或 js/pages/{writing,post,music}.js。tools 只有静态标题。页脚在 index.astro:33–54，不是所有页面的通用组件。
5. admin/*.html 由根文件复制，独立加载 Studio CSS 和 js/admin。articles/*.html 也是完整文档，独立加载 css/style.css 和 js/main.js，不参加 Astro 的持久化承诺。浏览器扩展 browser-extension/manifest.json、content.js、popup.js 为导入工具。scripts/ 有迁移、配置、旧导航同步、导出工具，均非 Pages 构建步骤。
6. src/dev/design-editor/server.mjs:6–32,79–85 仅开发服务挂载，?design=1 提供编辑器。src/design/home-layout.json 是生产输入，defaults 与本地 previous 分别服务重置与恢复。gallery-fixtures.js 仅 DEV + ?albums=demo。未调用编辑器保存。
7. archive 共 55 文件 28,578,087 B，含旧 HTML、CSS、JS、Word、ZIP、解包 XML 与图片。六个忽略的 .tmp-chrome* 目录仅统计体积约 201 MB，未读取用户浏览数据。另有 .env、supabase/.temp、.astro、node_modules、dist 与本机设计备份，均未作为业务源码。根 README、DEPLOYMENT、PROJECT_STRUCTURE、MIGRATION、SUPABASE_SETUP 与功能 README 用于交叉检查，以构建链为准。

## 问题

|编号|位置与证据|影响|建议|改动风险与验证|
|---|---|---|---|---|
|A01 P1|README.md:13–37 推荐根 Python 服务，js/admin/home-albums.js:3–4 从根解析到不存在的 app，dashboard.js:1 静态导入它。astro-site/astro.config.mjs:7–10 配合预览 /Zoey-site/admin/ 四宽均 404，admin/index.html 200|旧预览可能连后台初始化都无法执行，两套入口误导回归|文档区分历史静态阅读与 Astro 开发，预览测试显式 index.html，保留线上地址|低，核对 / 和子路径、登录后 next，另测 Pages 目录索引，不能外推线上 404|
|A02 P2|src/pages/[section].astro:7–17 每个正则直接取 [0] 或 [1]，依赖引号、属性顺序和 page-shell 前缀|改根模板可能使构建失败或抽错内容|先为四个 main 与元数据加断言，再逐页转为 Astro 片段|高，四页标题、主区 DOM、data-page、深链、旧静态入口分别比对|
|A03 P2|astro-site/scripts/legacy.mjs:20–29,34–40 监听 change/add 且只覆盖三目录，递归复制没有移除旧条目|长期本地 public 可能残留已撤文件，新增资源热更新不一致。本次旧新 dist 路径无多余项|隔离构建用清单核对来源，先报差异，避免清理手工 public|中，在副本模拟增改与撤出，核对所有输出路径|
|A04 P2|astro-site/scripts/version-assets.mjs:5–12,23–31 对多目录用一个摘要，仅改根及 admin HTML。两篇 articles 第 11、119 或 199 行仍带固定旧版本，js/main.js:1–3 另带历史查询串|后台改动也刷新前台缓存，文章链可能长期沿用旧 URL|先补文章入口版本验证，再按影响范围评估拆分摘要|中，比较两次构建 URL 变化及刷新结果，验证文章导航与保护逻辑|
