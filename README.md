# Torin 数字社区

基于 HTML、CSS 和 JavaScript 的个人数字空间，包含讨论区、实验室、自习室、笔记、收藏夹、习惯打卡、纪念日、单位换算和画板，支持深色和浅色模式。

## 本地运行

使用静态 HTTP 服务运行项目根目录，例如 npx serve .。直接以 file:// 打开无法正确加载绝对路径资源。

## 配置讨论区

讨论区使用 Supabase Auth 和 PostgreSQL。部署自己的实例前，请在 app.js 中替换项目 URL 和公开的 publishable key；不要放入 service role key。确认站主账号已注册并验证邮箱后，将 forum.sql 里的 owner@example.com 换成站主邮箱，并在 Supabase SQL 编辑器中执行。

历史专栏来自旧的 notes 表。若需要显示历史内容，需自行创建该表并设置合适的只读 RLS 策略；不需要时，可调整 forum.js 中的历史专栏查询。部署前请自行检查权限及数据备份。

随手笔记、收藏、打卡、纪念日和画板数据保存在浏览器本地，清除浏览器数据或更换设备后不会自动同步。

## 许可

采用 MIT License，详见 LICENSE。
