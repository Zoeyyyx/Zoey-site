# 样式与渲染基线

PostCSS 解析 26 个非归档 CSS，共 2,763 条规则、287 次相同上下文选择器再现、同块同属性再声明 0、11 个 important、53 条 display:none。按原始条件字符串有 43 种媒体条件，含书写空格差异。另有 Astro 内联和 JS 动态生成，未计入这组数。解析成功不等于所有属性值在所有浏览器有效，未确认可直接删除的非法声明。

|编号|路径、证据与影响|建议|风险与验证|
|---|---|---|---|
|C01 P1|app/site.css:1–9 令首页、笔记、视觉共取 home 与 notes。css/style.css:1–13 使探索、文章、音乐还取 admin、旧 gallery。1440 首页 12 个 CSS 响应合计 58,929 B，探索 65,993 B 初始只命中 7.3%。@import 需先发现入口样式|先逐页记录规则来源，在原有顺序下隔离后台和旧页面规则，再评估合并请求|高，覆盖率不含所有交互。冷进及双向切页比较导航、侧栏、深链、媒体与登录页|
|C02 P2|css/theme.css:6897–6904,7011–7017 桌面标题下距 28→4、操作区上距 12→4。src/styles/home-record.css:23–30 多一层 .home-page，实际是 0 和 32px。theme 949 条规则中有 275 次选择器再现|以最终 computed 为准，按组件追踪属性胜者，合并时保留 line-height 等未被覆盖的声明|高，1440 与 1025 边界逐属性对照。仅保留最后一块会改变页面|
|C03 P2|app/home-layout.js:11–53 从 JSON 注入 important，src/design/home-layout.json:2–23 设置封面、隐藏页脚导航、字距和网格。另有 home.js:246–254 写入根与 body 变量。静态 CSS 无法单独还原页面|记录动态属性所有者，保留设计覆盖层与切页清理，复用 home-record.css:2–13 的间距和半径变量|高，比较首屏、滚动、还原、760/761、1024/1025 以及 ?design=1，不能直接删除 important|
|C04 P2|css/pages/notes.css:108–110,204 隐藏侧栏标签、图控制和非活动视图。app/notes.js:505–546,977–983 仍生成控件。1440 实测两个侧栏组、两个面板均 display none，旧 data-tag 点击超时，右侧 data-detail-tag 正常|保持隐藏及现有右侧筛选，先跳过不可见区刷新，切入后按需生成|中高，筛选后切换三视图检查选择和键盘焦点，见 J02|
|C05 P3|css/theme.css:2816,6982 仍有旧 activity-heatmap 伪元素，当前 app/creation-calendar.js:4,71 使用 creation-calendar 与 data-day。旧选择器增加来源混淆|按旧入口和新日历拆分归属，旧站确认前列 C|中，跨日悬停、键盘、点击、切月和窄屏比对|

## 保护值

|视口|导航声音区宽|菜单显示|标题宽|
|---|---|---|---|
|390|160|grid，44px|342|
|768|102|none|620|
|1024|160|none|620|
|1440|136|none|620|

值来自 evidence/*-_style.json，单位 CSS px。Chrome 测试有 15px 滚动条，视口与内容宽度不同。src/styles/navigation.css:148–165 的 640、760、850、1024 与首页设计断点并不相同。max-width 640 命中源码 18 次，980 为 16 次，760 为 9 次。保留不同功能的边界，不对齐到任意统一值。

css/shared.css:143–146 的 reduced-motion、navigation.css:106 的转场、photo-music.css:172 和 gallery.css:322 的 transform 重置均有状态用途。css/studio.css:4 全局隐藏规则需限制在 Studio 载入范围。内联 style、hover、焦点、图库全屏、动画过程中未完全覆盖的规则均禁止凭 Coverage 清除。高优先级示例为 C02 和 C05。视觉验收对比位置、字号、字距、颜色、行高、裁切、滚动和动效，动态内容先定时定数据。
