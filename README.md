# Zoey Site

[线上网站](https://zoeyyyx.github.io/Zoey-site/) 使用 Astro 7 静态构建、浏览器模块、Supabase 和 GitHub Pages。部署环境使用 Node.js 24。

## 在 PowerShell 中启动

```powershell
cd astro-site
npm ci
npm run dev
```

打开终端显示的地址。后台用 `/admin/login.html`。根目录的静态 HTTP 服务只适合旧页面，不包含 Astro 路由和持久导航。

## 按发布路径预览

在 astro-site 中运行以下命令，访问预览地址下的 `/Zoey-site/`。

```powershell
$env:SITE_BASE='/Zoey-site/'
npm run build
npm run check:dist
npm run preview
```

停止预览后执行 `Remove-Item Env:SITE_BASE` 恢复根路径。若后台模块或样式过旧，检查是否编辑了生成副本，重启 npm run dev。没有数据时先区分网络、公开配置、发布状态和权限。

## 目录与配置

- astro-site/src 负责页面、布局和组件，public/app 负责浏览器交互。根目录 js、css、admin、articles 及素材在构建前同步。
- 根目录 js/lib/runtime-config.js 仅允许公开配置。已有配置可以直接开发。需重新生成时按[开发指南](docs/DEVELOPMENT.md)操作，切勿把服务端凭据写入站点。
- supabase 保存迁移和函数。数据库变更独立于 Pages。main 推送或手动运行 pages.yml 会部署 astro-site/dist。

[架构](docs/ARCHITECTURE.md) · [开发与测试](docs/DEVELOPMENT.md) · [重构报告](docs/REFACTOR-REPORT.md)
