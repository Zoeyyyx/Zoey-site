# 站点架构

## 从源文件到浏览器

1. astro-site/scripts/legacy.mjs 将根目录 admin、articles、assets、audio、images、css 和 js 同步至 public。public/app、nav-fonts 和 .nojekyll 单独维护。同步是复制，删除源文件后要在干净工作树验证发布集合。
2. src/pages/index、notes、gallery 是 Astro 页面。动态入口 [section].astro 从根目录 writing、post、music、tools 的 HTML 读取正文。src/lib/section.ts 验证唯一主区域和元信息并保留原标记。根目录 index、notes、gallery 仍服务旧入口。独立文章、后台保留文件 URL。
3. Layout 组织导航、字体和有序公共 CSS。生产构建将六份同目录基础样式按 scripts/styles.mjs 的顺序组合成 css/site-common.css，保留原文件供后台和旧入口使用。栏目仅加载对应样式，跨栏目断点归 css/pages/section-responsive.css。theme 最后生效。Astro 编译组件样式。scripts/version-assets.mjs 给公开模块与 CSS 添加内容版本。
4. public/app/site.js 在 astro:before-swap 中止当前页面，after-swap 同步导航，page-load 按页面挂载。首页按功能分为日历、栏目预览、照片墙、黑胶和布局控制。笔记由 app/notes.js 注入公开加载函数，js/pages/notes.js 管理时间线、筛选和视图，js/lib/note-links.js 计算关联。

## 音乐和媒体

Header 跨路由持久化。js/components/background-music.js 管理共享 Audio、队列、进度、频谱和导航控制。mini-deck 使用现有播放接口。后台队列、原本地回退和作品与乐评的播放协调均在浏览器处理。切页只清理页面级订阅。硬刷新会重新创建文档。

画册、日历、照片墙和后台首页共用 js/services/gallery-data.js 与 gallery-images.js。列表优先缩略图，查看器按需解析图片，按保留集合撤销对象 URL。旧 app 模块仅转出接口。原始媒体与公开地址独立保留。

## 内容发布

浏览器的 js/lib/supabase-client.js 在模块内复用 SDK 客户端。构建不需要管理凭据。js/services 按笔记、文章、音乐、画册和站点设置组织。read-pages 对列表追加 id 排序，每页 500 条。服务端上限若低于 500 需要另行适配。多页不是一致性快照。

公开读取按 is_published 过滤。published 仅供公开加载器按函数复用，30 秒内复用，随后到 90 秒前允许先返回旧值并刷新，到期等待新值。后台预览不共享草稿。上传走 Storage，保存走表或画册 RPC，公开内容在后续读取时更新。发布状态不能撤销已公开的媒体 URL。

admin 独立验证会话和 admin_users，最终权限由 RLS、Storage 及函数检查决定。后台标题生成使用 Edge Function，失败沿用正文摘要。不可把前端隐藏视为授权。私有画册下载与普通公开桶分开处理。

## 扩展

新增页面先选用 Layout 和已有服务，遵守 BASE_URL。新增交互由挂载函数接收 AbortSignal，异步结束后再检查是否仍在页面。只有多个调用者遵循相同规则时才抽取接口。同步补充 tests/browser.mjs 的路由、数据夹具和断言。
