# Daytalk

30 天生活英语。每天的听力、逐句复听、答题、跟读、生词和三轮语音对练共用同一份课程数据。

## 发布

- 使用 Node 22 或更新版本运行 `npm run build` 和 `npm test`。无需安装前端依赖。
- `compose.mjs` 将 src 中的界面、脚本和词典打包到 dist/index.html。dist 下的音频、美术和字体属于版本化原始资源，请勿删除 dist。构建时保留这些资源。
- Cloudflare Workers 从 main 构建。构建命令为 `npm run build`，部署命令为 `npx wrangler deploy`，静态目录为 dist。提交时一并更新构建好的首页。
- ChatGPT Sites 的原网址有独立的发布版本。更新课程时需同步发布该站点，或由发布者在原网址设置统一入口。两个域名可共享 Supabase 数据，浏览器会话按域名隔离。
- 请按顺序在 lessons.js 末尾追加新课，保留课程序号和行号。对应添加 tracks/N.mp3、tracks/Nr.mp3 和词典、时间轴、配图。不要重新编号历史课程。新版本按课程数量生成日历和进度。

## 账户和数据

使用 Supabase Auth 管理密码、访问令牌和会话刷新。用户名对应保留域下的内部登录标识。无需邮箱，现阶段没有邮件找回密码功能。注册接口只允许固定格式的用户名，在服务端通过限流后创建新用户。不会向真实邮件地址赋予验证状态。
前端使用 src/project.js 的项目网址和公开发布键。可在构建时成对覆盖这两项。严禁把 service role 或私密密钥放入静态页面。变更项目时也需同步部署注册函数、配置允许来源和公开键，并配置相应的表结构。

已连接的项目中已有 lesson_progress、daily_checkins、vocabulary_items、mistake_items、user_profiles 及 study_sessions 和用户隔离策略。supabase/migrations 下的增量迁移依赖这些表，无需对线上库重复执行。daytalk_sync 为按用户隔离的状态快照，daytalk_save 在同一事务内按版本更新快照及明细。冲突时按本地变更与云端新状态合并。tests/sync.sql 在事务内检查版本冲突、明细写入和账户隔离并回滚，仅用于开发测试。

旧浏览器数据仅在登录用户选择导入后合并。录音用于本次回听，语音识别由浏览器提供，可能由其语音服务处理。Daytalk 的学习记录不包含音频或对话原文。
