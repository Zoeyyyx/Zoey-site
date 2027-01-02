# 重构前回归基线

## 保护与复现

基准 main...origin/main，6deb12bfdace53c7e74a958c08b0f231ef87dfd8。未暂存 Header.astro +4、navigation.css +51、background-music.js +38，合计 +93。完整路径为 astro-site/src/components/Header.astro、astro-site/src/styles/navigation.css、js/components/background-music.js。提示目前写“单击播放／暂停、左右拖动切歌”。保留 950ms 延迟、5s 自动关闭、会话去重和离页清理。未发现其余未跟踪非忽略文件。

1. 以 git ls-files 的文件名读取工作树实际字节，独立目录复制 320 个文件和已安装 node_modules，隔离 .env、浏览器资料与本地备份。未在原工程运行会写 public 或 dist 的命令。原 dist 172 文件 19,490,660 B，新 dist 数量体积相同，非逐文件相同承诺。
2. 在副本 astro-site，设置 SITE_BASE=/Zoey-site/，npm run build 成功，日志 Astro 构建 7 页 2.10 s。使用 Astro preview API 同一 base，dev API 使用 /。开发根 200，gallery.html?albums=demo 200。并非 CI Ubuntu npm ci 重装验证。首次临时长路径复制失败和 CLI 服务冲突均在副本外部解决，最终数据来自成功运行。
3. package.json 只有 dev、build、preview。无项目 test、lint、类型检查脚本，未发现独立测试套件。没有安装额外检查器。80 个脚本 AST 与 26 CSS 解析通过，不能替代 Astro 类型检查、Deno 类型检查和 lint。缓存虚拟时钟及关联基准见 04。
4. [证据索引](09-EVIDENCE.md) 提供 390、768、1024、1440 四宽首屏与交互截图，另有 760、761、1025 首页。每次新 Chrome 上下文，拦截所有外部请求，SDK 用本地桩，音频为两段静音。studio- 前缀是模拟已登录的只读空后台，off- 是禁用 JS，_style 为样式补采，gallery_html_albums_demo 为开发演示。未录生产截图。截图为视口，非整页。全部记录未观察到文档横向超宽，不能排除局部遮挡。
5. JSON errors 中 ERR_FAILED 对应刻意屏蔽的外部请求，external 记录涉及的主机。另见四宽 admin/ 404。最终页面记录无其他已捕获的控制台警告、脚本异常或 HTTP 失败。记录截止采样和交互结束，未覆盖长期运行。最初点击隐藏的 data-tag 超时，改用可见 data-detail-tag 后成功。单张演示的下一张按钮禁用，切换测试改用 16 张画册。

## 文档与交互

所有生产预览路径加 /Zoey-site/ 前缀。根对应 index.html。表中路径共 15 个文档，全部显式入口在上述条件下 200。查询串和锚点为同文档状态。

|路径|功能与结果|边界|
|---|---|---|
|/|封面、统计、栏目预览、热力图、迷你黑胶、照片墙、页脚。实测栏目悬停与有内容日期点击，390 菜单展开|真实照片墙、不同月份数据和设计保存未测|
|notes.html|时间线、右侧标签、关键词、卡片、关系图切换完成。?note= 由 app/notes.js:1257–1258 定位|单条合成数据，未覆盖大图拖动及所有键盘组合|
|writing.html、post.html|分类、搜索、推荐、最近文章、?slug= 详情。实测空列表与无 slug|有效线上 slug 未测|
|music.html|作品与乐评、?review=、#track-，独立原生音频|未访问真实音源或第三方嵌入|
|gallery.html|公开空态、?album=、photo 参数、preview=1 代码核对。开发画册显示系列与标题，390、1440 均从 01/16 → 02/16 → 点击首缩略图 01/16 → 返回隐藏|未覆盖生产私有下载、全屏、过期重试、真实预览权限|
|tools.html|只显示探索标题|无 Doremi 入口可测|
|articles/amy-1st-solo-album.html、articles/northwest-sand-part-1.html|静态文章直访、正文图片，独立文档|不承诺切入后音频持续|
|admin/login.html、admin/index.html|登录表单、概览、首页封面与画册配置|未认证进入管理页均转登录。模拟身份只展示 UI|
|admin/notes.html、admin/posts.html、admin/music.html、admin/gallery.html|笔记标题与发布、文章、作品/乐评/队列、画册导入与发布。取四宽模拟界面|未提交表单、调用实际写接口或验证生产角色|

**音乐交互** 见 [首页记录](evidence/1440-home.json)。点击后 paused=false，滚轮纵向 130 后仍为同一首。ArrowRight 选择静音第二首。首页 0.503005 秒切到笔记后 2.476274 秒仍未暂停，点击后 2.91975 秒 paused=true。按钮文字在立即采样时尚未更新，判断取媒体状态。前后模拟查询均 8 次。js/components/background-music.js:219–246 实现按键和横向拖动，未绑定 wheel。未实测触屏拖动、真实首响和长时间后台切换。

**禁用 JS** 七个主文档导航文字仍在。首页保留封面、此刻与页脚，标题、主要操作和日历缺失。笔记、视觉、音乐、文章详情留加载文案，文章列表剩分类与搜索框架，探索仍有标题。见 [首页](evidence/off-1440-home.png) 与 [视觉](evidence/off-1440-gallery_html.png)。

|编号|证据与影响|建议|风险与验收|
|---|---|---|---|
|T01 P2|src/pages/index.astro:18,25–27 容器为空，app/home.js:400–406 才生成文案和交互。notes.astro:47–64 及 gallery.astro:42 依赖脚本。脚本不可用时访客可能持续等待|优先将固定首屏文本放入静态模板，动态列表提供明确的无脚本说明，避免重复 DOM|中，禁用 JS 检查可读，开启后比较首帧、最终布局及切页事件次数|
|T02 P2|astro-site/package.json:5–12 和 .github/workflows/pages.yml:25–37 仅构建发布，无回归门槛|保留隔离桩，先加入 15 文档及跨页播放、画册、四页模板断言|低，用独立副本离线运行，注入缺失数据和网络失败，确保不会访问生产写接口|

## 交付核验

320 个跟踪文件与副本逐字节一致，172 个新产物与原 dist 同路径逐字节一致。附 [隔离复测脚本与说明](evidence/replay/README.md)。脚本按本次多轮采集合并，浏览器采集脚本已检查语法，合并版未再次全跑。
