# 保留与删除判定

A 有局部不可达和无副作用证据。B 可合并，行为须保留。C 需确认外部引用、历史工具或设计意图。D 是有效依赖。未证明可删的整文件一律保留。[逐文件及符号表](09-EVIDENCE.md) 的静态命中不能单独升级为 A。

|编号分类|路径、证据与影响|建议|风险与验收|
|---|---|---|---|
|R01 P3 A|astro-site/public/app/home.js:20,265–288,331–398。两个局部函数 resolveFeaturedStory 与 renderSignalsGrid 无调用、导出或回调引用，signalsGrid 仅后者消费，index.astro:21–30 没有该节点。留下失效精选与随机内容逻辑|后续按 93 行整体清理，保留 renderHomePreview、日历最新项、统计与 mountPreviews|低，构建、首页四宽、栏目悬停、日历深链逐项核对|
|R02 P3 A|astro-site/public/app/notes.js:881–890,893–894,903–908。getFilterSummary、getRelatedNotes 只有声明。latest 与 currentMonth 不参与统计，getLatestMonth:243–245 仅读数组|后续清 18 行，保留函数 getLatestMonth 本体和 195–208 的 related 计算|低，复核月切换、标签、统计、关系节点半径及筛选|
|R03 P2 B|js/pages/notes.js:4 与 app/notes.js:6 连续 401 行相同，js/pages/home.js:745 和 app/home.js:329 连续 73 行相同。旧模板头如 tools.html:21 与 index.html:20 连续 99 行相同|旧入口仍可能独立运行，先将共同转换做输入输出测试，停止无目的双份手改|中，对照旧页面与两篇文章，保持各自的初始化方式|
|R04 P3 C|app/deck.js:8,76,163 与 app/turntable.css:1 起为旧唱机，入口改用 home.js:4,328 和 mini-deck.js:1–16。src/styles/home-record.css:79–105 仍有 record-deck 和 vinyl 规则。旧资源随 public 发布，未见当前页面加载 deck.js|保留观察，确认外链与设计快照后再移出发布集合。arm、bearing、hub、platter、reflection SVG 按动态拼接归 C|中，核对设计模式、静态 URL、截图、黑胶与音量行为。不能删除整个 turntable 目录|
|R05 P3 B|js/admin/dashboard.js:10,26,29,56 输出加载、导航状态。静态脚本中 36 行匹配 console/TODO/FIXME/debugger，含有效错误上报|只收敛启动及点击日志，保留失败诊断，避免输出载荷|低，模拟登录、导航、请求拒绝，检查错误信息仍可用|
|R06 P3 C|src/design/home-layout.json:14–17 recentTitle 未在当前首页找到同名 data-design-id，ZoeyCat.astro:4–7 使用 cat 与隐藏标题。开发 editor.js:22 有单次 scope 声明|核对旧方案导入前暂留，避免丢失旧草稿|中，导入旧快照但不应用，验证编辑器选中与重置|

合计 A 为 111 个物理行、工作区原始换行下 4,579 B。此数是源码体积，不代表网络节省。A 整文件、静态资源均为 0。未进行实际删除试验。

## 历史决策表

- **D** 根 writing.html、post.html、music.html、tools.html 和 js/pages 对应三个动态模块。tools.html:141–143 只有“探索”。仓库未见有效 Doremi 路由或重定向，不能由此撤销外部旧地址。
- **C** 根 index.html、notes.html、gallery.html 与 js/pages/home、notes、gallery.js。它们不生成新版三页，但根静态服务、迁移工具或旧访问者仍可能使用。archive 与本机备份同属 C。归档 XML 和 Word 媒体不在 Pages 产物中。
- **D** js/main.js、global-header.js、sidebar.js、content-protection.js 与 articles 两个直访页。Header.astro 是 Astro 入口，global-header.js:145–158 在缺 shell 时生成旧标记，还负责绑定移动菜单。不能因为 Astro 已有 Header 就删后者。
- **D** js/{notes,gallery,writing}-data.js 被 scripts/migrate-content.js:140–142 通过文件路径加载，线上页面没有用它们伪造请求成功。js/lib/runtime-config.example.js 为配置样本。浏览器扩展图标经 manifest，开发缩略图经 gallery-fixtures.js:29–38 拼接。public 下 .nojekyll、字体许可、品牌尺寸、mini-deck 动态图标均需保留。
- **D** js/components/background-music.js:7–14,159–165 的本地 MP3 和旧 floating-music-player 存储键负责回退及历史音量迁移，未发现第二套运行中的底部浮窗。音乐作品与乐评使用原生控件，不能随旧 UI 删除。
- **D** 画册网格实际在 src/pages/gallery.astro:42 和 app/gallery.js:267–306，不存在独立 AlbumGrid.astro。AlbumViewer、无 album_id 单图适配、私有路径下载、旧 URL 兼容、管理员预览均保留。assets/images/home-hero.svg 仍供后台回退。**C** 其他历史外链、数据库路径和未实际访问的导出按 09 逐项保留。
- 直接依赖仅 astro，配置、组件及 CLI 实际使用。Babel 扫描未证明有可删 import。17 个未见跨文件名称的导出中 bindSignOut、getSupabaseConfig 等本文件仍调用。静态计数不能认定未使用。
