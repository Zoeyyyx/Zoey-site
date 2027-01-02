# 数据、发布与权限

**范围仅为本地定义。** 没有连接生产项目、发起登录、调用 Edge、上传文件或执行 SQL。当前 grants、实际策略、桶、函数版本、身份、行数上限和延迟均未验证。

## 读写路径

- Layout.astro:34–36 → runtime-config.js 公开配置 → CDN SDK → js/lib/supabase-client.js:1–39 模块缓存一个客户端，启用会话持久化。全站浏览器源码只发现该处 createClient。不同文档或不同版本 URL 是不同模块实例。app/published.js 按加载函数身份合并，固定函数 publicRows 被日历、照片墙共用，预览不进此缓存。
- js/admin/login.js:13–25 限制 next，auth.js:39–85 检查会话和 admin_users，shared.js:6–27 阻止表单原生提交并初始化。前端跳转只影响界面，写入依赖数据库策略。catalog.js:4–10 的本地私有分类按用户区分，不能并入公开 site_settings。
- 笔记编辑 js/admin/notes.js:120,152,192 → services/notes-service.js:44–78,102–122 → notes。无标题先尝试 generate-note-title，失败用正文节选。generate-note-title/index.ts:55–65、backfill-note-titles/index.ts:66–76 检查用户和管理员。浏览器扩展手工导入走 import-x-manual，config.toml:1–2 关闭平台 JWT 校验，函数 index.ts:201–225 另验专用凭据，:285–304 默认发布，明确 false 才是草稿。不能认定无鉴权，也不能将该配置复制到其他函数。
- 文章与音乐通过 js/services/posts-service.js、music-service.js 管理 posts、music_items、music_reviews、background_music_tracks。公开页按 is_published 查询，post 和 review 另按 slug。后台首页 dashboard.js:341–375 写并回读 home_hero，home-albums.js:1–4 与 js/lib/home-albums.js:1–18 管理 home_preview_albums。两个 setting 是不同键。
- 画册导入 gallery-photo-import.js → gallery-upload.js:93–109,152–155 两个 worker → gallery-media.js:18–37 非覆盖上传、恢复与清理 → 成员记录。gallery-publication.js:77–109 重新读取、核验资源和更新时间、RPC save_gallery_album_members、回读顺序与可见性。app/gallery-data.js:9–16,52–67 每 500 条分页，分表并行，按位置/日期/id 排序。:87–93 兼容单图。管理员预览还需 preview=1 和成员身份。
- schema.sql:187–195 旧 images、covers、audio 为公开桶。storage.js:46–70 UUID 路径、upsert false、缓存 3600，公开 URL 与行发布标志分离。20261216034200_gallery_media.sql:4–29 为私有桶，20261216035000_gallery_published_media.sql:3–15 把读取限定在操作、已发布父子和路径。管理员签名预览与公开下载不可混用。
- legacy.mjs:5–14,34–40 过滤本地覆盖与环境文件并校验配置。构建文件清单无 .env、SQL、runtime-config.local.js。仅见站点路径、公开客户端配置与标题服务参数，未发现需要在此披露的私有凭据。构建校验并非全库秘密扫描保证，未检查远端日志或历史提交中的敏感值。

## 发现

|编号|路径与证据|影响|建议|风险与验证|
|---|---|---|---|---|
|D01 P1|supabase/policies.sql:96–102 旧作品策略只看 is_published。migrations/20261216033100_gallery_albums.sql:203–218 移除旧名并加入父画册条件。旧脚本重新创建的是不同名策略|若迁移后再次运行旧脚本，可能并存并放宽行读取。未证实线上执行过，Storage 另有校验|将初始化、升级、只读预检、提案分开列出先后关系，保留已应用历史，禁止把旧策略当通用修复|高，在一次性库核对匿名、普通用户、管理员、未发布父项与单图矩阵，线上只授权后只读比对|
|D02 P1|js/lib/utils.js:135–148 检出 HTML 直接返回，js/pages/post.js:39 写入 innerHTML，music.js:220 插入乐评，posts-service.js:17–19 原样保留正文|富文本进入页面依赖作者、导入及上游处理可信。未验证存在不可信发布者|规定受支持标记、属性、媒体来源与导入审核，在共同渲染边界使用经验证的净化方案|高，用本地合法历史文章、链接、图片、排版做快照，确认非许可标记不会进入页面，不接触生产内容|
|D03 P1|notes-service.js:80–96、posts-service.js:24–40、music-service.js:93–122 没有 range。writing.js:197 默认 *，列表不使用正文。home.js:14 为字数加载 content_html。notes.js:193 再按 orderIndex 排序，与服务端次序不同|内容增加后传输增长，超过服务返回上限时列表、统计或时间线可能不完整，跨页排序边界不稳|先做明确字段投影和稳定末级 id，复用画册翻页模式。字数保持完整再考虑缓存，避免首批数据冒充总量|中高，构造 0、499、500、501、多页及同时间记录，核对总数、顺序、全文和标签|
|D04 P2|js/services/storage.js:46–55 与 schema.sql:187–195 公开桶先上传再关联内容，区别于私有 gallery-media|下架内容或保存失败不能视为撤销已知媒体地址|在后台明确普通资源公开语义，记录未关联上传待核，保留重试复用，不自动删对象|高，在本地模拟保存失败、重试、切换账号、下架，核对地址与权限边界|
|D05 P2|js/admin/dashboard.js:22,115,196–211 默认用 home-hero.svg，src/pages/index.astro:3,16 与 app/home.js:235–254 默认走 JPG 派生 WebP|缺失设置时后台预览可能与访客封面不同|先标识默认来源，再共享构建产物清单，继续支持原 SVG 地址|中，比较缺值、旧路径、有效远端和失败回退四态|
|D06 P2|js/services/notes-service.js:51–76 生成失败静默取节选，app/notes.js:136–141 还有展示兜底。import-x-manual/index.ts:295–301 保存 length 等字段，不写 source_kind，app/notes.js:190,309–311 另有依赖此字段的分类|用户难分生成与回退，当前手工导入不会直接提供该分类标识|统一临时标题规则，向编辑者报告回退，保留历史分类读取|中，模拟空标题、超时、手写标题和旧数据，确保不会覆盖手写内容|

## SQL 文件角色

19 个 SQL 中 9 个 migration。schema、policies 是基础快照，REMOTE_SETUP 含重复片段，两个 FIX_BACKGROUND_MUSIC_RLS 文件第 1–2 行已变注释。20261224150000_secure_background_tracks.sql:3–23 启用 RLS、撤销匿名写入并限定管理策略，与 REMOTE_SETUP:95 起重合 21 行。更早的 20260521010000_background_music_tracks.sql 与 policies 存在相同管理员策略，策略名不同可能并存，不能据此推定线上已收紧。画册先核对 PRECHECK、SUMMARY、VERIFY 和 ROLLBACK 文档，GALLERY_PUBLISHED_DOWNLOAD_PROPOSAL.sql:1 明示仅评审，RLS_DEBUG 不是部署入口。20261224133000_gallery_drawing_upload.sql 另有绘画上传条件。未重放任何脚本。
