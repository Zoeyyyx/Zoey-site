# 证据索引

## 冷启动采样

单位 ms 和 B。首绘列用 paint 数组末值，通常为 FCP。长任务列是各任务时长。Coverage 是已命中源码字符比例，CSS 按规则范围，JS 按 V8 嵌套范围近似计算。仅统计本机 .css / .js URL，不含内联脚本。资源合计不含 HTML 文档、模拟 SDK 与被拦截外网。样本条件见 06。

|样本|load|首绘|LCP|CLS|长任务|请求数|合计|CSS|JS|字体|CSS命中|JS命中|
|---|---|---|---|---|---|---|---|---|---|---|---|---|
|1440-home|187|224|224|0|[]|48|552156|58929|53461|10640|19.6%|43.8%|
|1440-_sample_0|106|92|92|0|[]|48|552156|58929|53461|10640|19.6%|43.8%|
|1440-_sample_1|101|84|84|0|[]|48|552156|58929|53461|10640|19.6%|43.8%|
|390-home|262|244|244|0.00451|[81]|48|552156|58929|53461|10640|—|—|
|760-home|100|92|92|0.00411|[]|48|552156|58929|53461|10640|—|—|
|761-home|92|88|88|0|[]|48|320574|58929|53461|10640|—|—|
|768-home|282|232|232|0|[76]|48|320574|58929|53461|10640|—|—|
|1024-home|172|160|160|0|[]|48|552156|58929|53461|10640|—|—|
|1025-home|100|92|92|0|[]|48|552156|58929|53461|10640|—|—|
|1440-notes_html|172|276|276|0|[]|31|143303|53544|35172|10640|19.6%|44.0%|
|1440-writing_html|132|100|100|0|[]|35|3124994|65993|25546|2989508|12.1%|35.3%|
|1440-post_html|134|128|128|0.00416|[]|35|3123632|65993|24184|2989508|11.5%|33.8%|
|1440-music_html|102|84|84|0|[]|34|3124911|65993|25463|2989508|10.1%|32.1%|
|1440-gallery_html|110|84|84|0.00077|[]|35|149470|56849|38034|10640|11.4%|29.4%|
|1440-tools_html|100|88|88|0|[]|32|142733|65993|22153|10640|7.3%|29.0%|
|1440-articles_amy_1st_solo_album_html|203|212|212|0|[]|24|3121582|63863|6009|2978868|8.4%|61.5%|
|1440-articles_northwest_sand_part_1_html|211|204|204|0|[60]|27|4221577|63863|6009|2978868|8.8%|61.5%|
|1440-gallery_html_albums_demo|218|208|300|0.00077|[]|52|3568650|303021|286153|10640|—|—|
|390-gallery_html_albums_demo|108|96|196|0.09621|[]|52|3568650|303021|286153|10640|—|—|
|studio-1440-admin_index_html|89|60|236|0.22004|[]|23|79237|4369|30488|0|40.4%|33.6%|

## 全部页面与状态

点击首列查看截图，第二列为测量原始记录。res 每行为路径、transferSize、encodedBodySize、duration。style 顺序为类名、display、position、fontFamily、fontSize、color、opacity、transform、可选的上下 margin 和行高、矩形。errors 含人为拦截。首页 music 依次记录页面、按钮名、本地保存状态、模拟查询、播放秒数、是否暂停。各样本宽度见文件名，390 高 844，其余高 900。

|截图|记录|状态|最终路径|文档宽|额外交互|
|---|---|---|---|---|---|
|[1024-_style](evidence/1024-_style.png)|[JSON](evidence/1024-_style.json)|200|/Zoey-site/|1009||
|[1024-admin_](evidence/1024-admin_.png)|[JSON](evidence/1024-admin_.json)|404|/Zoey-site/admin/|1024||
|[1024-admin_gallery_html](evidence/1024-admin_gallery_html.png)|[JSON](evidence/1024-admin_gallery_html.json)|200|/Zoey-site/admin/login.html|1024||
|[1024-admin_index_html](evidence/1024-admin_index_html.png)|[JSON](evidence/1024-admin_index_html.json)|200|/Zoey-site/admin/login.html|1024||
|[1024-admin_login_html](evidence/1024-admin_login_html.png)|[JSON](evidence/1024-admin_login_html.json)|200|/Zoey-site/admin/login.html|1024||
|[1024-admin_music_html](evidence/1024-admin_music_html.png)|[JSON](evidence/1024-admin_music_html.json)|200|/Zoey-site/admin/login.html|1024||
|[1024-admin_notes_html](evidence/1024-admin_notes_html.png)|[JSON](evidence/1024-admin_notes_html.json)|200|/Zoey-site/admin/login.html|1024||
|[1024-admin_posts_html](evidence/1024-admin_posts_html.png)|[JSON](evidence/1024-admin_posts_html.json)|200|/Zoey-site/admin/login.html|1024||
|[1024-articles_amy_1st_solo_album_html](evidence/1024-articles_amy_1st_solo_album_html.png)|[JSON](evidence/1024-articles_amy_1st_solo_album_html.json)|200|/Zoey-site/articles/amy-1st-solo-album.html|1009||
|[1024-articles_northwest_sand_part_1_html](evidence/1024-articles_northwest_sand_part_1_html.png)|[JSON](evidence/1024-articles_northwest_sand_part_1_html.json)|200|/Zoey-site/articles/northwest-sand-part-1.html|1009||
|[1024-gallery_html](evidence/1024-gallery_html.png)|[JSON](evidence/1024-gallery_html.json)|200|/Zoey-site/gallery.html|1009||
|[1024-home](evidence/1024-home.png)|[JSON](evidence/1024-home.json)|200|/Zoey-site/|1009||
|[1024-music_html](evidence/1024-music_html.png)|[JSON](evidence/1024-music_html.json)|200|/Zoey-site/music.html|1009||
|[1024-notes_html](evidence/1024-notes_html.png)|[JSON](evidence/1024-notes_html.json)|200|/Zoey-site/notes.html|1009||
|[1024-post_html](evidence/1024-post_html.png)|[JSON](evidence/1024-post_html.json)|200|/Zoey-site/post.html|1009||
|[1024-tools_html](evidence/1024-tools_html.png)|[JSON](evidence/1024-tools_html.json)|200|/Zoey-site/tools.html|1009||
|[1024-writing_html](evidence/1024-writing_html.png)|[JSON](evidence/1024-writing_html.json)|200|/Zoey-site/writing.html|1009||
|[1025-home](evidence/1025-home.png)|[JSON](evidence/1025-home.json)|200|/Zoey-site/|1010||
|[1440-_sample_0](evidence/1440-_sample_0.png)|[JSON](evidence/1440-_sample_0.json)|200|/Zoey-site/|1425||
|[1440-_sample_1](evidence/1440-_sample_1.png)|[JSON](evidence/1440-_sample_1.json)|200|/Zoey-site/|1425||
|[1440-_style](evidence/1440-_style.png)|[JSON](evidence/1440-_style.json)|200|/Zoey-site/|1425||
|[1440-admin_](evidence/1440-admin_.png)|[JSON](evidence/1440-admin_.json)|404|/Zoey-site/admin/|1440||
|[1440-admin_gallery_html](evidence/1440-admin_gallery_html.png)|[JSON](evidence/1440-admin_gallery_html.json)|200|/Zoey-site/admin/login.html|1440||
|[1440-admin_index_html](evidence/1440-admin_index_html.png)|[JSON](evidence/1440-admin_index_html.json)|200|/Zoey-site/admin/login.html|1440||
|[1440-admin_login_html](evidence/1440-admin_login_html.png)|[JSON](evidence/1440-admin_login_html.json)|200|/Zoey-site/admin/login.html|1440||
|[1440-admin_music_html](evidence/1440-admin_music_html.png)|[JSON](evidence/1440-admin_music_html.json)|200|/Zoey-site/admin/login.html|1440||
|[1440-admin_notes_html](evidence/1440-admin_notes_html.png)|[JSON](evidence/1440-admin_notes_html.json)|200|/Zoey-site/admin/login.html|1440||
|[1440-admin_posts_html](evidence/1440-admin_posts_html.png)|[JSON](evidence/1440-admin_posts_html.json)|200|/Zoey-site/admin/login.html|1440||
|[1440-articles_amy_1st_solo_album_html](evidence/1440-articles_amy_1st_solo_album_html.png)|[JSON](evidence/1440-articles_amy_1st_solo_album_html.json)|200|/Zoey-site/articles/amy-1st-solo-album.html|1425||
|[1440-articles_northwest_sand_part_1_html](evidence/1440-articles_northwest_sand_part_1_html.png)|[JSON](evidence/1440-articles_northwest_sand_part_1_html.json)|200|/Zoey-site/articles/northwest-sand-part-1.html|1425||
|[1440-gallery_html](evidence/1440-gallery_html.png)|[JSON](evidence/1440-gallery_html.json)|200|/Zoey-site/gallery.html|1425||
|[1440-gallery_html_albums_demo](evidence/1440-gallery_html_albums_demo.png)|[JSON](evidence/1440-gallery_html_albums_demo.json)|200|/gallery.html|1425|[1](evidence/1440-gallery_html_albums_demo-1.png) [2](evidence/1440-gallery_html_albums_demo-2.png) [3](evidence/1440-gallery_html_albums_demo-3.png) [4](evidence/1440-gallery_html_albums_demo-4.png)|
|[1440-home](evidence/1440-home.png)|[JSON](evidence/1440-home.json)|200|/Zoey-site/|1425|[calendar](evidence/1440-home-calendar.png) [nav](evidence/1440-home-nav.png) [swap](evidence/1440-home-swap.png)|
|[1440-music_html](evidence/1440-music_html.png)|[JSON](evidence/1440-music_html.json)|200|/Zoey-site/music.html|1425||
|[1440-notes_html](evidence/1440-notes_html.png)|[JSON](evidence/1440-notes_html.json)|200|/Zoey-site/notes.html|1425|[cards](evidence/1440-notes_html-cards.png) [graph](evidence/1440-notes_html-graph.png) [search](evidence/1440-notes_html-search.png) [tag](evidence/1440-notes_html-tag.png)|
|[1440-post_html](evidence/1440-post_html.png)|[JSON](evidence/1440-post_html.json)|200|/Zoey-site/post.html|1425||
|[1440-tools_html](evidence/1440-tools_html.png)|[JSON](evidence/1440-tools_html.json)|200|/Zoey-site/tools.html|1425||
|[1440-writing_html](evidence/1440-writing_html.png)|[JSON](evidence/1440-writing_html.json)|200|/Zoey-site/writing.html|1425||
|[390-_style](evidence/390-_style.png)|[JSON](evidence/390-_style.json)|200|/Zoey-site/|375||
|[390-admin_](evidence/390-admin_.png)|[JSON](evidence/390-admin_.json)|404|/Zoey-site/admin/|390||
|[390-admin_gallery_html](evidence/390-admin_gallery_html.png)|[JSON](evidence/390-admin_gallery_html.json)|200|/Zoey-site/admin/login.html|390||
|[390-admin_index_html](evidence/390-admin_index_html.png)|[JSON](evidence/390-admin_index_html.json)|200|/Zoey-site/admin/login.html|390||
|[390-admin_login_html](evidence/390-admin_login_html.png)|[JSON](evidence/390-admin_login_html.json)|200|/Zoey-site/admin/login.html|390||
|[390-admin_music_html](evidence/390-admin_music_html.png)|[JSON](evidence/390-admin_music_html.json)|200|/Zoey-site/admin/login.html|390||
|[390-admin_notes_html](evidence/390-admin_notes_html.png)|[JSON](evidence/390-admin_notes_html.json)|200|/Zoey-site/admin/login.html|390||
|[390-admin_posts_html](evidence/390-admin_posts_html.png)|[JSON](evidence/390-admin_posts_html.json)|200|/Zoey-site/admin/login.html|390||
|[390-articles_amy_1st_solo_album_html](evidence/390-articles_amy_1st_solo_album_html.png)|[JSON](evidence/390-articles_amy_1st_solo_album_html.json)|200|/Zoey-site/articles/amy-1st-solo-album.html|375||
|[390-articles_northwest_sand_part_1_html](evidence/390-articles_northwest_sand_part_1_html.png)|[JSON](evidence/390-articles_northwest_sand_part_1_html.json)|200|/Zoey-site/articles/northwest-sand-part-1.html|375||
|[390-gallery_html](evidence/390-gallery_html.png)|[JSON](evidence/390-gallery_html.json)|200|/Zoey-site/gallery.html|375||
|[390-gallery_html_albums_demo](evidence/390-gallery_html_albums_demo.png)|[JSON](evidence/390-gallery_html_albums_demo.json)|200|/gallery.html|375|[1](evidence/390-gallery_html_albums_demo-1.png) [2](evidence/390-gallery_html_albums_demo-2.png) [3](evidence/390-gallery_html_albums_demo-3.png) [4](evidence/390-gallery_html_albums_demo-4.png)|
|[390-home](evidence/390-home.png)|[JSON](evidence/390-home.json)|200|/Zoey-site/|375|[menu](evidence/390-home-menu.png)|
|[390-music_html](evidence/390-music_html.png)|[JSON](evidence/390-music_html.json)|200|/Zoey-site/music.html|375||
|[390-notes_html](evidence/390-notes_html.png)|[JSON](evidence/390-notes_html.json)|200|/Zoey-site/notes.html|375||
|[390-post_html](evidence/390-post_html.png)|[JSON](evidence/390-post_html.json)|200|/Zoey-site/post.html|375||
|[390-tools_html](evidence/390-tools_html.png)|[JSON](evidence/390-tools_html.json)|200|/Zoey-site/tools.html|375||
|[390-writing_html](evidence/390-writing_html.png)|[JSON](evidence/390-writing_html.json)|200|/Zoey-site/writing.html|375||
|[760-home](evidence/760-home.png)|[JSON](evidence/760-home.json)|200|/Zoey-site/|745||
|[761-home](evidence/761-home.png)|[JSON](evidence/761-home.json)|200|/Zoey-site/|746||
|[768-_style](evidence/768-_style.png)|[JSON](evidence/768-_style.json)|200|/Zoey-site/|753||
|[768-admin_](evidence/768-admin_.png)|[JSON](evidence/768-admin_.json)|404|/Zoey-site/admin/|768||
|[768-admin_gallery_html](evidence/768-admin_gallery_html.png)|[JSON](evidence/768-admin_gallery_html.json)|200|/Zoey-site/admin/login.html|768||
|[768-admin_index_html](evidence/768-admin_index_html.png)|[JSON](evidence/768-admin_index_html.json)|200|/Zoey-site/admin/login.html|768||
|[768-admin_login_html](evidence/768-admin_login_html.png)|[JSON](evidence/768-admin_login_html.json)|200|/Zoey-site/admin/login.html|768||
|[768-admin_music_html](evidence/768-admin_music_html.png)|[JSON](evidence/768-admin_music_html.json)|200|/Zoey-site/admin/login.html|768||
|[768-admin_notes_html](evidence/768-admin_notes_html.png)|[JSON](evidence/768-admin_notes_html.json)|200|/Zoey-site/admin/login.html|768||
|[768-admin_posts_html](evidence/768-admin_posts_html.png)|[JSON](evidence/768-admin_posts_html.json)|200|/Zoey-site/admin/login.html|768||
|[768-articles_amy_1st_solo_album_html](evidence/768-articles_amy_1st_solo_album_html.png)|[JSON](evidence/768-articles_amy_1st_solo_album_html.json)|200|/Zoey-site/articles/amy-1st-solo-album.html|753||
|[768-articles_northwest_sand_part_1_html](evidence/768-articles_northwest_sand_part_1_html.png)|[JSON](evidence/768-articles_northwest_sand_part_1_html.json)|200|/Zoey-site/articles/northwest-sand-part-1.html|753||
|[768-gallery_html](evidence/768-gallery_html.png)|[JSON](evidence/768-gallery_html.json)|200|/Zoey-site/gallery.html|753||
|[768-home](evidence/768-home.png)|[JSON](evidence/768-home.json)|200|/Zoey-site/|753||
|[768-music_html](evidence/768-music_html.png)|[JSON](evidence/768-music_html.json)|200|/Zoey-site/music.html|753||
|[768-notes_html](evidence/768-notes_html.png)|[JSON](evidence/768-notes_html.json)|200|/Zoey-site/notes.html|753||
|[768-post_html](evidence/768-post_html.png)|[JSON](evidence/768-post_html.json)|200|/Zoey-site/post.html|753||
|[768-tools_html](evidence/768-tools_html.png)|[JSON](evidence/768-tools_html.json)|200|/Zoey-site/tools.html|753||
|[768-writing_html](evidence/768-writing_html.png)|[JSON](evidence/768-writing_html.json)|200|/Zoey-site/writing.html|753||
|[off-1440-gallery_html](evidence/off-1440-gallery_html.png)|[JSON](evidence/off-1440-gallery_html.json)|200|/Zoey-site/gallery.html|1425||
|[off-1440-home](evidence/off-1440-home.png)|[JSON](evidence/off-1440-home.json)|200|/Zoey-site/|1425||
|[off-1440-music_html](evidence/off-1440-music_html.png)|[JSON](evidence/off-1440-music_html.json)|200|/Zoey-site/music.html|1425||
|[off-1440-notes_html](evidence/off-1440-notes_html.png)|[JSON](evidence/off-1440-notes_html.json)|200|/Zoey-site/notes.html|1425||
|[off-1440-post_html](evidence/off-1440-post_html.png)|[JSON](evidence/off-1440-post_html.json)|200|/Zoey-site/post.html|1425||
|[off-1440-tools_html](evidence/off-1440-tools_html.png)|[JSON](evidence/off-1440-tools_html.json)|200|/Zoey-site/tools.html|1425||
|[off-1440-writing_html](evidence/off-1440-writing_html.png)|[JSON](evidence/off-1440-writing_html.json)|200|/Zoey-site/writing.html|1425||
|[studio-1024-admin_gallery_html](evidence/studio-1024-admin_gallery_html.png)|[JSON](evidence/studio-1024-admin_gallery_html.json)|200|/Zoey-site/admin/gallery.html|1024||
|[studio-1024-admin_index_html](evidence/studio-1024-admin_index_html.png)|[JSON](evidence/studio-1024-admin_index_html.json)|200|/Zoey-site/admin/index.html|1024||
|[studio-1024-admin_music_html](evidence/studio-1024-admin_music_html.png)|[JSON](evidence/studio-1024-admin_music_html.json)|200|/Zoey-site/admin/music.html|1024||
|[studio-1024-admin_notes_html](evidence/studio-1024-admin_notes_html.png)|[JSON](evidence/studio-1024-admin_notes_html.json)|200|/Zoey-site/admin/notes.html|1024||
|[studio-1024-admin_posts_html](evidence/studio-1024-admin_posts_html.png)|[JSON](evidence/studio-1024-admin_posts_html.json)|200|/Zoey-site/admin/posts.html|1024||
|[studio-1440-admin_gallery_html](evidence/studio-1440-admin_gallery_html.png)|[JSON](evidence/studio-1440-admin_gallery_html.json)|200|/Zoey-site/admin/gallery.html|1440||
|[studio-1440-admin_index_html](evidence/studio-1440-admin_index_html.png)|[JSON](evidence/studio-1440-admin_index_html.json)|200|/Zoey-site/admin/index.html|1440||
|[studio-1440-admin_music_html](evidence/studio-1440-admin_music_html.png)|[JSON](evidence/studio-1440-admin_music_html.json)|200|/Zoey-site/admin/music.html|1440||
|[studio-1440-admin_notes_html](evidence/studio-1440-admin_notes_html.png)|[JSON](evidence/studio-1440-admin_notes_html.json)|200|/Zoey-site/admin/notes.html|1440||
|[studio-1440-admin_posts_html](evidence/studio-1440-admin_posts_html.png)|[JSON](evidence/studio-1440-admin_posts_html.json)|200|/Zoey-site/admin/posts.html|1440||
|[studio-390-admin_gallery_html](evidence/studio-390-admin_gallery_html.png)|[JSON](evidence/studio-390-admin_gallery_html.json)|200|/Zoey-site/admin/gallery.html|390||
|[studio-390-admin_index_html](evidence/studio-390-admin_index_html.png)|[JSON](evidence/studio-390-admin_index_html.json)|200|/Zoey-site/admin/index.html|390||
|[studio-390-admin_music_html](evidence/studio-390-admin_music_html.png)|[JSON](evidence/studio-390-admin_music_html.json)|200|/Zoey-site/admin/music.html|390||
|[studio-390-admin_notes_html](evidence/studio-390-admin_notes_html.png)|[JSON](evidence/studio-390-admin_notes_html.json)|200|/Zoey-site/admin/notes.html|390||
|[studio-390-admin_posts_html](evidence/studio-390-admin_posts_html.png)|[JSON](evidence/studio-390-admin_posts_html.json)|200|/Zoey-site/admin/posts.html|390||
|[studio-768-admin_gallery_html](evidence/studio-768-admin_gallery_html.png)|[JSON](evidence/studio-768-admin_gallery_html.json)|200|/Zoey-site/admin/gallery.html|768||
|[studio-768-admin_index_html](evidence/studio-768-admin_index_html.png)|[JSON](evidence/studio-768-admin_index_html.json)|200|/Zoey-site/admin/index.html|768||
|[studio-768-admin_music_html](evidence/studio-768-admin_music_html.png)|[JSON](evidence/studio-768-admin_music_html.json)|200|/Zoey-site/admin/music.html|768||
|[studio-768-admin_notes_html](evidence/studio-768-admin_notes_html.png)|[JSON](evidence/studio-768-admin_notes_html.json)|200|/Zoey-site/admin/notes.html|768||
|[studio-768-admin_posts_html](evidence/studio-768-admin_posts_html.png)|[JSON](evidence/studio-768-admin_posts_html.json)|200|/Zoey-site/admin/posts.html|768||

## 代码清点

分组采用文件职责，兼容组包括仍被文章、迁移脚本使用的模块。原始物理行含空行注释，配置、文档、XML、锁文件及二进制不计代码行。构建与前后台组含复制到站点的共享文件，不等于每个文件都有运行时命中。

|类别与后缀|文件|行|字节|
|---|---|---|---|
|SQL与函数 .sql|19|1779|78250|
|SQL与函数 .ts|3|670|18817|
|兼容或候选 .css|1|86|4576|
|兼容或候选 .html|3|593|24197|
|兼容或候选 .js|9|3569|129840|
|前后台及构建 .astro|9|443|20791|
|前后台及构建 .css|23|16992|402596|
|前后台及构建 .html|12|1819|104008|
|前后台及构建 .js|56|10537|394400|
|前后台及构建 .mjs|3|83|3616|
|工具开发 .css|2|470|6823|
|工具开发 .html|1|73|2224|
|工具开发 .js|6|2604|76256|
|工具开发 .mjs|3|236|8333|
|工具开发 .ps1|1|51|1218|
|归档 .css|1|2550|47316|
|归档 .html|1|78|21048|
|归档 .js|7|1004|33113|
|第三方 .js|1|1|75505|

## CSS 逐文件

重复指同一文件及同一条件下再次出现相同选择器文本，不等于视觉等效。

|文件|规则|important|隐藏|重复|
|---|---|---|---|---|
|astro-site/public/app/site.css|0|0|0|0|
|astro-site/public/app/turntable.css|53|1|0|0|
|astro-site/src/dev/design-editor/editor.css|56|0|1|2|
|astro-site/src/styles/album-viewer.css|37|0|3|0|
|astro-site/src/styles/creation-calendar.css|35|0|0|1|
|astro-site/src/styles/gallery.css|74|1|1|0|
|astro-site/src/styles/home-record.css|81|0|1|1|
|astro-site/src/styles/navigation.css|44|1|2|1|
|astro-site/src/styles/photo-music.css|59|1|1|0|
|browser-extension/popup.css|27|0|1|0|
|css/admin-gallery.css|135|1|7|1|
|css/admin.css|127|0|0|0|
|css/base.css|10|0|0|0|
|css/components.css|68|0|0|0|
|css/header.css|57|0|4|0|
|css/home.css|193|0|0|1|
|css/layout.css|78|0|0|1|
|css/pages/gallery.css|121|1|1|1|
|css/pages/notes.css|217|0|3|0|
|css/pages/tools.css|27|0|0|0|
|css/pages/writing.css|91|0|0|0|
|css/shared.css|9|4|0|0|
|css/sidebar.css|43|0|3|0|
|css/studio.css|172|1|7|3|
|css/style.css|0|0|0|0|
|css/theme.css|949|0|18|275|

## 代码相同区段

去行首尾空白后按文件对取 SequenceMatcher 最长连续命中，至少 12 行。只作下界样本，重叠不可相加。

|文件A|行|文件B|行|相同行数|
|---|---|---|---|---|
|js/pages/notes.js|4|astro-site/public/app/notes.js|6|401|
|tools.html|21|index.html|20|99|
|tools.html|19|gallery.html|19|81|
|tools.html|42|notes.html|42|78|
|writing.html|63|index.html|62|78|
|writing.html|63|notes.html|63|78|
|js/pages/home.js|745|astro-site/public/app/home.js|329|73|
|music.html|19|gallery.html|19|61|
|tools.html|19|music.html|19|61|
|music.html|21|index.html|20|59|
|writing.html|84|music.html|84|57|
|writing.html|63|tools.html|63|57|
|supabase/functions/generate-note-title/index.ts|23|supabase/functions/backfill-note-titles/index.ts|34|47|
|writing.html|19|gallery.html|19|40|
|supabase/policies.sql|265|supabase/migrations/20260521010000_background_music_tracks.sql|66|37|
|supabase/policies.sql|203|supabase/migrations/20260502000000_music_reviews.sql|35|36|
|supabase/migrations/20260521010000_background_music_tracks.sql|69|supabase/REMOTE_SETUP.sql|117|34|
|supabase/policies.sql|268|supabase/REMOTE_SETUP.sql|117|34|
|js/services/notes-service.js|105|js/services/gallery-service.js|50|24|
|js/services/notes-service.js|105|js/services/music-service.js|184|24|
|js/services/posts-service.js|67|js/services/gallery-service.js|50|24|
|js/services/posts-service.js|67|js/services/music-service.js|184|24|
|js/services/posts-service.js|67|js/services/notes-service.js|105|24|
|supabase/migrations/20261224150000_secure_background_tracks.sql|3|supabase/REMOTE_SETUP.sql|95|21|
|admin/music.html|16|admin/index.html|16|18|
|admin/notes.html|16|admin/index.html|16|18|
|admin/notes.html|16|admin/music.html|16|18|
|admin/posts.html|16|admin/index.html|16|18|
|admin/posts.html|16|admin/music.html|16|18|
|admin/posts.html|16|admin/notes.html|16|18|
|articles/northwest-sand-part-1.html|8|articles/amy-1st-solo-album.html|8|17|
|admin/index.html|16|admin/gallery.html|17|15|
|admin/music.html|16|admin/gallery.html|17|15|
|admin/notes.html|16|admin/gallery.html|17|15|
|admin/posts.html|16|admin/gallery.html|17|15|
|supabase/functions/import-x-manual/index.ts|82|supabase/functions/backfill-note-titles/index.ts|89|15|
|js/admin/posts.js|45|js/admin/notes.js|50|14|
|supabase/schema.sql|201|supabase/migrations/20260430000000_x_manual_import_source_fields.sql|9|13|
|supabase/schema.sql|135|supabase/REMOTE_SETUP.sql|29|12|

## 局部声明与导出复核

前表按 AST 文件内单次标识符筛查，后表按外部源码未见导出名筛查。非作用域证明，导出可在本文件内部使用。A 仅限 02 明确范围，其余默认 C。

|文件|行|符号|类型|
|---|---|---|---|
|astro-site/public/app/home.js|265|resolveFeaturedStory|FunctionDeclaration|
|astro-site/public/app/home.js|331|renderSignalsGrid|FunctionDeclaration|
|astro-site/public/app/notes.js|881|getFilterSummary|FunctionDeclaration|
|astro-site/public/app/notes.js|893|latest|VariableDeclarator|
|astro-site/public/app/notes.js|894|currentMonth|VariableDeclarator|
|astro-site/public/app/notes.js|903|getRelatedNotes|FunctionDeclaration|
|astro-site/src/dev/design-editor/editor.js|22|scope|VariableDeclarator|
|js/pages/home.js|551|resolveFeaturedStory|FunctionDeclaration|
|js/pages/home.js|747|renderSignalsGrid|FunctionDeclaration|
|js/pages/notes.js|876|getFilterSummary|FunctionDeclaration|
|js/pages/notes.js|888|latest|VariableDeclarator|
|js/pages/notes.js|889|currentMonth|VariableDeclarator|
|js/pages/notes.js|898|getRelatedNotes|FunctionDeclaration|

|文件|行|导出|
|---|---|---|
|astro-site/public/app/deck.js|8|deckMarkup|
|astro-site/public/app/deck.js|76|mountDeck|
|js/admin/music-review-autofill.js|240|generateNeteaseOutchain|
|js/admin/shared.js|31|bindSignOut|
|js/admin/shared.js|92|textPreview|
|js/lib/auth.js|58|getNextUrl|
|js/lib/auth.js|62|redirectToLogin|
|js/lib/gallery-image.js|58|makeThumbnail|
|js/lib/photo-import.js|8|photoNameOrder|
|js/lib/site-config.js|1|getSiteConfig|
|js/lib/site-config.js|5|getSiteBasePath|
|js/lib/supabase-client.js|3|getSupabaseConfig|
|js/lib/supabase-client.js|12|hasSupabaseConfig|
|js/lib/utils.js|69|formatMonthLabel|
|js/lib/utils.js|161|toggleHidden|
|js/lib/utils.js|167|createElementFromHtml|
|js/lib/utils.js|173|sortByDateDesc|

## 静态资源逐项去向

仅按文件名匹配非归档源文件，可能同名误中。D 仅指有明确用途，C 包含历史和待核的间接引用。未列入命中列的数据库、JSON、动态拼接按 02 复核。

|资源|字节|分类|文件名命中或说明|
|---|---|---|---|
|archive/assets/images/gallery-temp.jpg|400060|C|动态/清单/归档，见 02|
|archive/assets/images/home-hero.gallery-copy.jpg|400060|C|动态/清单/归档，见 02|
|archive/temp/temp-writing-extract/word/media/image1.png|515510|C|articles/northwest-sand-part-1.html|
|archive/temp/temp-writing-extract/word/media/image10.jpeg|107198|C|articles/northwest-sand-part-1.html|
|archive/temp/temp-writing-extract/word/media/image11.jpeg|91824|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image12.jpeg|90337|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image13.jpeg|39355|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image14.jpeg|97756|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image15.jpeg|64132|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image16.png|352770|C|articles/northwest-sand-part-1.html|
|archive/temp/temp-writing-extract/word/media/image17.jpeg|96388|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image18.jpeg|95487|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image19.jpeg|126623|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js, js/writing-data.js|
|archive/temp/temp-writing-extract/word/media/image2.png|250422|C|articles/northwest-sand-part-1.html|
|archive/temp/temp-writing-extract/word/media/image20.png|1201133|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image21.png|1856105|C|articles/northwest-sand-part-1.html|
|archive/temp/temp-writing-extract/word/media/image22.jpeg|272072|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image23.png|812326|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image3.jpeg|235135|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image4.jpeg|196732|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image5.png|1105190|C|articles/northwest-sand-part-1.html|
|archive/temp/temp-writing-extract/word/media/image6.jpeg|351765|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image7.jpeg|193580|C|articles/northwest-sand-part-1.html|
|archive/temp/temp-writing-extract/word/media/image8.jpeg|354163|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|archive/temp/temp-writing-extract/word/media/image9.jpeg|159859|C|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|assets/audio/deixar-instrumental-pedro-mizutani-skinshape.mp3|2424515|D|js/components/background-music.js|
|assets/brand/zoey-v2.2-192.png|7533|D|admin/gallery.html, admin/index.html, admin/login.html, admin/music.html, admin/notes.html, admin/posts.html, articles/amy-1st-solo-album.html, articles/northwest-sand-part-1.html, astro-site/src/layouts/Layout.astro, gallery.html, index.html, music.html, notes.html, post.html, tools.html, writing.html|
|assets/brand/zoey-v2.2-32.png|1164|D|admin/gallery.html, admin/index.html, admin/login.html, admin/music.html, admin/notes.html, admin/posts.html, articles/amy-1st-solo-album.html, articles/northwest-sand-part-1.html, astro-site/src/layouts/Layout.astro, gallery.html, index.html, music.html, notes.html, post.html, tools.html, writing.html|
|assets/brand/zoey-v2.2-512.png|21385|D|admin/gallery.html, admin/index.html, admin/login.html, admin/music.html, admin/notes.html, admin/posts.html, articles/amy-1st-solo-album.html, articles/northwest-sand-part-1.html, astro-site/src/layouts/Layout.astro, gallery.html, index.html, music.html, notes.html, post.html, tools.html, writing.html|
|assets/brand/zoey-v2.2.ico|41917|D|admin/gallery.html, admin/index.html, admin/login.html, admin/music.html, admin/notes.html, admin/posts.html, articles/amy-1st-solo-album.html, articles/northwest-sand-part-1.html, astro-site/src/layouts/Layout.astro, gallery.html, index.html, music.html, notes.html, post.html, tools.html, writing.html|
|assets/brand/zoey-v2.2.svg|565|D|admin/gallery.html, admin/index.html, admin/login.html, admin/music.html, admin/notes.html, admin/posts.html, articles/amy-1st-solo-album.html, articles/northwest-sand-part-1.html, astro-site/src/components/Header.astro, astro-site/src/layouts/Layout.astro, gallery.html, index.html, js/components/global-header.js, music.html, notes.html, post.html, tools.html, writing.html|
|assets/fonts/方正屏显雅宋.ttf|2978568|D|css/shared.css|
|assets/images/home-hero.svg|2960|D|css/home.css, css/theme.css, js/admin/dashboard.js, js/pages/home.js|
|astro-site/public/app/turntable/arm.svg|3448|C|动态/清单/归档，见 02|
|astro-site/public/app/turntable/bearing.svg|2058|C|动态/清单/归档，见 02|
|astro-site/public/app/turntable/chassis.svg|3165|D|astro-site/public/app/turntable.css|
|astro-site/public/app/turntable/dial.svg|47281|D|astro-site/public/app/deck.js|
|astro-site/public/app/turntable/hub.svg|1739|C|动态/清单/归档，见 02|
|astro-site/public/app/turntable/key-white.svg|1733|D|astro-site/public/app/turntable.css|
|astro-site/public/app/turntable/key-yellow.svg|1734|D|astro-site/public/app/turntable.css|
|astro-site/public/app/turntable/label.webp|72434|D|astro-site/public/app/deck.js|
|astro-site/public/app/turntable/next.svg|1629|D|动态/清单/归档，见 02|
|astro-site/public/app/turntable/pause.svg|1626|D|astro-site/public/app/deck.js|
|astro-site/public/app/turntable/platter.svg|1869|C|动态/清单/归档，见 02|
|astro-site/public/app/turntable/play.svg|1614|D|astro-site/public/app/deck.js|
|astro-site/public/app/turntable/prev.svg|1627|D|动态/清单/归档，见 02|
|astro-site/public/app/turntable/reflection.svg|91902|C|动态/清单/归档，见 02|
|astro-site/public/app/turntable/scale.svg|4880|D|astro-site/public/app/deck.js|
|astro-site/public/app/turntable/vinyl.svg|16505|D|astro-site/public/app/deck.js|
|astro-site/public/nav-fonts/brand.woff2|1232|D|astro-site/src/styles/navigation.css|
|astro-site/public/nav-fonts/en.woff2|5336|D|astro-site/src/styles/navigation.css|
|astro-site/public/nav-fonts/zh.woff2|3172|D|astro-site/src/styles/navigation.css|
|astro-site/src/assets-home-cover.jpg|4670811|D|astro-site/src/pages/index.astro|
|astro-site/src/assets/cat/zoey-cat.svg|65063|D|astro-site/src/components/ZoeyCat.astro|
|astro-site/src/dev/gallery-reference.png|2562960|D|astro-site/src/dev/gallery-fixtures.js|
|astro-site/src/dev/viewer-thumbs/cover-1.jpg|294813|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/cover-2.jpg|14577|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/cover-3.jpg|25192|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/cover-5.jpg|33647|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/cover-6.jpg|21075|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image11.jpg|4699|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image12.jpg|3057|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image13.jpg|2425|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image14.jpg|4419|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image15.jpg|5141|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image17.jpg|5074|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image18.jpg|6207|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image19.jpg|2839|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image20.jpg|9623|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image22.jpg|6420|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image23.jpg|4126|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image3.jpg|2786|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image4.jpg|5022|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image6.jpg|9278|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image8.jpg|12766|D|动态/清单/归档，见 02|
|astro-site/src/dev/viewer-thumbs/image9.jpg|3214|D|动态/清单/归档，见 02|
|browser-extension/icons/icon-128.png|2324|D|动态/清单/归档，见 02|
|browser-extension/icons/icon-16.png|406|D|动态/清单/归档，见 02|
|browser-extension/icons/icon-48.png|962|D|动态/清单/归档，见 02|
|images/articles/amy-solo-album-cover.jpg|28595|D|articles/amy-1st-solo-album.html, js/writing-data.js|
|images/articles/northwest-sand/media/image1.png|515510|D|articles/northwest-sand-part-1.html|
|images/articles/northwest-sand/media/image10.jpeg|107198|D|articles/northwest-sand-part-1.html|
|images/articles/northwest-sand/media/image11.jpeg|91824|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image12.jpeg|90337|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image13.jpeg|39355|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image14.jpeg|97756|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image15.jpeg|64132|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image16.png|352770|D|articles/northwest-sand-part-1.html|
|images/articles/northwest-sand/media/image17.jpeg|96388|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image18.jpeg|95487|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image19.jpeg|126623|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js, js/writing-data.js|
|images/articles/northwest-sand/media/image2.png|250422|D|articles/northwest-sand-part-1.html|
|images/articles/northwest-sand/media/image20.png|1201133|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image21.png|1856105|D|articles/northwest-sand-part-1.html|
|images/articles/northwest-sand/media/image22.jpeg|272072|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image23.png|812326|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image3.jpeg|235135|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image4.jpeg|196732|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image5.png|1105190|D|articles/northwest-sand-part-1.html|
|images/articles/northwest-sand/media/image6.jpeg|351765|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image7.jpeg|193580|D|articles/northwest-sand-part-1.html|
|images/articles/northwest-sand/media/image8.jpeg|354163|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/articles/northwest-sand/media/image9.jpeg|159859|D|articles/northwest-sand-part-1.html, astro-site/src/dev/gallery-fixtures.js|
|images/gallery/050330.jpg|400060|D|js/gallery-data.js|
|images/gallery/250406.jpg|517746|D|js/gallery-data.js|
|images/gallery/250425.jpg|381195|D|js/gallery-data.js|
|images/gallery/250511.jpg|386306|D|js/gallery-data.js|
|images/gallery/250531.jpg|219981|D|js/gallery-data.js|

## 构建分布

|格式|文件|字节|
|---|---|---|
|dist |6|13|
|dist .css|21|402501|
|dist .html|15|211499|
|dist .ico|1|41917|
|dist .jpeg|16|2572406|
|dist .jpg|6|1933883|
|dist .js|66|616452|
|dist .mp3|1|2424515|
|dist .png|10|6123538|
|dist .svg|17|186335|
|dist .ttf|1|2978568|
|dist .txt|4|14257|
|dist .webp|5|1975036|
|dist .woff2|3|9740|

完整 320 文件清单、旧产物差异和新产物逐文件字节见 [inventory.json](evidence/inventory.json)。[static.json](evidence/static.json) 含依赖边、长函数、循环、监听及日志行、媒体条件、重复选择器位置。脚本相对路径以所在源文件解析，js/admin/home-albums.js 的两个 app 依赖需在 dist 根解析。
