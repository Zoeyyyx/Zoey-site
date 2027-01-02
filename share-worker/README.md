# 独立文章分享

仅使用 Cloudflare Workers、现有 Supabase Auth、Postgres 和私有 Storage。无需开通 Cloudflare 存储和图片产品。Worker 不依赖 Astro 运行。主站后台仍使用原登录会话。

## 数据流

- 首次生成、更新或换链时，Worker 用管理员 JWT 和 RPC_SECRET 读取已保存文章，生成 HTML 白名单快照。只接受项目公开桶 covers/posts、covers/legacy/posts、images/legacy/images/articles 的原始图片。源文件不变。
- 已登录后台逐张解码图片，通过 Canvas 以白底 JPEG 重新编码，最长边 2200px，去除原始 EXIF。每张源文件上限 20 MB，成品上限 10 MiB，每篇最多 40 张。透明及动画会丢失。后台只向 Worker 提交 JPEG 和签名批次，Worker 逐张核对管理员、文章版本、批次及序号后代为写入。只允许上传到 article-share-private，路径为文章 UUID / 随机批次 UUID / 序号.jpg。上传期间保持后台页面打开。
- Worker 验证批次签名、文章版本和快照修订号。数据库检查资源归属及存在性，原子更新 article_shares。失败不会提前切换快照。复制和预览已有快照不重传图片。
- 访客只访问 /s/令牌/ 和同路径下的图片序号。每次先按摘要校验活动状态和期限，再取映射中的私有对象。Worker 以专用非管理员身份下载，拒绝重定向，仅返回 JPEG 字节，不转发 Storage 响应头、错误或签名链接。仅管理员端能获得上传计划和原图来源。
- TOKEN_KEY 用于恢复链接和校验上传计划。撤销立即切断新请求，旧文件使用管理员 JWT 异步清理。已下载、在途和截图副本无法收回。品牌、图片水印、原文仍可能关联身份，请人工审阅。

## 发布顺序

先部署 Worker 与新版后台配套的上传协议 v2，再构建发布后台。旧 Worker 返回的图片计划不包含协议标记，新后台将停止操作，不会直连私有桶。上传中断可能留下孤儿对象，按文末说明清理。

## 首次配置

1. 在 Supabase SQL Editor 执行 migration.sql。要求已存在 public.posts、public.is_admin()、Auth 和 Storage。脚本创建独立私有桶及策略，检测到同名公开桶将回滚。可在上一版迁移上重跑，建议先备份。旧版已生成的图片不自动搬迁，需在原图仍可用时逐篇点“更新快照”保留链接。
2. 在 Supabase Authentication 的 Users 中创建一个专用、已确认邮箱的普通用户，使用独立高强度密码。不要加入 admin_users，勿使用人的账号、管理员账号或 service_role。记录用户 UUID。确保允许邮箱密码登录，检查已有自定义策略没有向普通用户开放其他敏感数据。
3. 初次部署在本地独立执行以下命令两次，将两次的 key 分别存为 RPC_SECRET 和 TOKEN_KEY。只有第一个 digest 用于下方 SQL。妥善保管，不提交 Git。已有部署沿用旧密钥。

   node -e "const c=require('node:crypto'),k=c.randomBytes(32).toString('hex');console.log({key:k,digest:c.createHash('sha256').update(k).digest('hex')})"

   insert into share_private.access_key(digest,reader_id) values ('第一组64位digest','专用用户UUID') on conflict(singleton) do update set digest=excluded.digest,reader_id=excluded.reader_id;

   如已设置 RPC_SECRET，仅执行 update share_private.access_key set reader_id='专用用户UUID' where singleton; 。不要把 share_private 加入 API 暴露 schema。不要公开 bucket。Reader 仅有有效分享图片的 SELECT 授权，不授予管理员身份。Worker 在每个运行实例中短暂复用 JWT。大量冷启动可能遇到 Auth 登录限流，检查实际用量与日志，按需限制独立域名请求速率。
4. 在 Cloudflare 使用独立域名。保持 HTTPS，关闭该域名缓存规则、注入脚本、分析及包含敏感 URL 的日志。Node 24 下在本目录运行 npm ci、npm test、npm run build 和 npx wrangler login。若没有 wrangler.local.toml，复制 wrangler.toml 为该文件。文件顶部启用并改成你控制的域名：

   routes = [{ pattern = "read.example.org", custom_domain = true }]

   执行 npx wrangler deploy --config wrangler.local.toml。Worker 未配齐密钥时不可用于正式分享。原部署需在 Cloudflare 中移除遗留的产品绑定并核对已发布版本。
5. 使用 npx wrangler secret put NAME --config wrangler.local.toml 逐项配置，或在 Worker 控制台使用 Secrets。origin 不含路径及末尾斜杠。
   - SHARE_ORIGIN 独立分享站 HTTPS origin
   - ADMIN_ORIGIN 后台 HTTPS origin，项目子目录不属于 origin
   - SUPABASE_URL 原项目 HTTPS origin
   - ANON_KEY 项目 legacy anon JWT
   - RPC_SECRET、TOKEN_KEY 来自第 3 步
   - READER_EMAIL、READER_PASSWORD 来自第 2 步，仅存 Worker Secrets
6. 设置 js/admin/article-share.js 中 SHARE_ORIGIN，仅使用自己控制的服务。公开仓库建议在私有构建中注入域名。重新构建发布 Astro 后台。先保存文章，再生成分享。原文章修改不自动改变快照。默认长期有效，可在数据库设置 expires_at。

## 验收和运维

npm test 通过 PGlite 执行迁移及策略，模拟 Auth 和 Storage HTTP。npm run dev 使用本地 Wrangler，若要联调请使用独立的测试项目和 .dev.vars，不连接生产写入。验证分享页面及图片请求均指向同一独立域名。用无痕窗口确认匿名用户无法读取私有桶，换链或撤销后重新请求旧页面和旧图均为 404。核对 Cloudflare Worker CPU 限额，特别是长文或公式较多的文章。

直接删原文、超时、上传中断或异步删除失败可能留下不可读的孤儿文件。按数据库 assets 和上传时间检查，排除近期批次后通过 Storage API 清理，勿直接删除 storage.objects 表记录。
