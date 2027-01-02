# 脚本、生命周期与复杂度

Babel 解析非归档非 vendor 的 JS、MJS、TS 共 80 文件，无解析错误。静态相对依赖图发现一组循环。动态拼接与 Astro 模板另行核对，不声称全图不存在其他环。超过 70 行的函数及所有检测边见 [static.json](evidence/static.json)。

|编号|路径与证据|实际影响|建议|风险与验证|
|---|---|---|---|---|
|J01 P1|app/home.js:53–60,400–426 四路 Promise.allSettled 不读 rejected，每路成功都 renderRecentStats、fillCalendar。creation-calendar.js:122–142 每次重建记录|失败源保持初始空数组，部分成功时显示为 0。一次挂载最多四次全量统计和日历更新|分离未就绪、失败、真空值。缓存分源统计，保留渐进展示并合并同帧写入|中，依次注入失败、乱序、慢请求和切页，核对字数、日历与最近更新|
|J02 P1|app/notes.js:195–208 每条 filter 整个集合，再 slice 四个。:977–983,1203–1219 输入时重建时间线、卡片和关系图，即便不可见|关联步骤 500 到 2,000 条中位从 3.311 增至 30.837 ms，另有隐藏 DOM 成本|按标签建立有序候选集合，保持原排序及前四关联。先更新活动视图，其他视图标记待刷新|高，比较同标签、跨月、直接关联、无标签、过滤数与图半径，逐字输入并记录 DOM 变动|
|J03 P2|js/admin/shared.js:1,27 导入 catalog，catalog.js:2 反向导入 setAdminNotice。:5–10 还持有模块缓存和 storage 监听|形成初始化顺序依赖。模拟后台成功，未确认当前崩溃|优先将通知函数当参数传入，保留本地标签隔离|中，重新跑依赖图与五个后台入口，模拟多标签页及损坏存储|
|J04 P2|app/published.js:3–20 在 refreshing 存在时跳过所有刷新分支。虚拟时钟 30s 发起挂起刷新，95s 仍返回旧值|超过代码中 90s 分支后旧数据仍可能被使用，慢响应延迟发布可见性|明确最大陈旧期限，设超时与代次保护，独立区分刷新失败与过期|中，复测并发、29.999/30/95 秒、晚到结果、登录退出。不要破坏去重|
|J05 P2|js/pages/music.js:277–286 作品和乐评共用 Promise.all 与错误分支，js/components/background-music.js:143–151 查询异常直接选本地|一路失败使另一列表也消失，队列真空与网络异常均表现为本地歌|隔离列表错误，保留本地回退并提供可诊断状态|中，模拟各源独立失败、空列表、深链和恢复播放|
|J06 P2|app/notes.js:1222–1247 文档级方向键和 Enter 仅排除输入、文本域与 select|焦点在按钮、链接时仍可能拦截原生键，持久导航也在范围内|限定阅读区及可处理目标，保留原有键盘浏览|中，键盘遍历导航、标签、弹窗、上下条，切页后再测。冲突为代码风险，未实测所有焦点组合|

## 实测与复核

- [关联步骤计时](evidence/notes-bench.json) 使用 Node 24.15.0 提取 notes.js:195–208 原语句，输入连续 ID、空直接关联、每条 1 个标签循环 10 类。每组预热 3 次，记录 9 次排序值。100、500、1000、2000 的中位分别为 0.154、3.311、8.547、30.837 ms。只含关联计算，未计 DOM，也不代表线上条数。
- app/site.js:6–40 使用 scope 防重复 mount，before-swap abort、after-swap 同步头部，动态 import 后看 signal。Header.astro:5 持久，global-header.js:142–158 以 headerReady 保护，pageshow 监听依赖头部持久的假设。若以后换掉 Header 要同时清理旧闭包。没有证据认定当前已有监听泄漏。
- app/mini-deck.js:34–57,95–109 共享播放器、按可见性暂停 rAF，abort 断开 observer。home-previews.js:88–135 有 offsetWidth 读与写交错，也有视口、后台、减少动效保护。photo-wall.js:147–165 用观察器。ZoeyCat.astro:11–22 断开自定义元素时调用清理。notes.js:405–412,470,991 以 aborted 拦截晚回调，不等同于取消所有任务。持续 CPU、堆增长与强制布局次数未定量。
- scope 失效只拦截部分 UI 回写。共享 publicRows 不传 signal，预览查询才传，见 gallery-data.js:34–44。共享请求若取消需避免中断其他订阅者。gallery.js:367–379 注销预览 Auth 订阅。未发现重复全局 Supabase 构造点。
- mountNotes 5–1271、createPhotoImporter 8–454、createAlbumViewer 3–417、mountHome 17–427、音乐 mountPage 8–291 跨数据、状态与 UI。建议只抽可独立验证的关联排序、资源生命周期、发布核对。避免按行数切割事件闭包。
