# 今天吃什么？选择困难终结器

一个可以公开部署的菜谱推荐小工具。用户进入 `/recipe-oracle` 后，先自己决定荤菜、素菜和主食数量，再确认食材，随后按口味和用时推荐一份今天能直接照着做的菜单。

## 当前选菜流程

1. 自己决定菜品数量：荤菜 0-3 个，素菜 0-4 个，主食固定 1 个。
2. 确认食材：只有点过“确定”的食材会进入下一步。
3. 第二步选择口味和用时筛选：口味支持不限、清淡、麻辣、汤菜、凉拌、下饭；用时支持不限、快手、正常、慢菜。
4. 系统为每个已确认食材展示最多 4 道候选成品菜；点击候选卡即可选中，菜品多时可以单独换一批，也可以全部换一批。
5. 如果第一步主食选中炒饭、饺子、拌面，会在第二步继续选择细分：炒饭种类、饺子馅儿或拌面浇头。
6. 系统会记录近期出现过的食材和菜品，后续随机时优先避开，但不会因为候选不够而卡住。
7. 结果页生成多道菜菜单，显示做法、口味、用时、适合场景和简单步骤，并支持分享菜单摘要。

## 默认数量

- 荤菜：默认 1 个，可调整为 0-3 个
- 素菜：默认 1 个，可调整为 0-4 个
- 主食：固定 1 个

## 本地运行

```bash
npm install
npm run dev
```

打开 `http://127.0.0.1:3000/recipe-oracle`。

## 构建检查

建议把项目放在英文路径下构建和部署，例如 `C:\projects\recipe-oracle-site`。Next 16 默认 Turbopack 在部分 Windows 中文路径下可能触发内部路径编码错误；如果必须放在中文路径，可以临时使用 `next build --webpack` 做构建检查。

```bash
npm run lint
npm run build
```

当前页面不依赖数据库、登录、本地后端或本机文件路径，可以静态预渲染并部署到 Vercel 或 Netlify。

## 环境变量

复制 `.env.example` 为 `.env.local`，本地按需填写：

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

`NEXT_PUBLIC_SITE_URL` 用于生成 canonical、Open Graph、Twitter Card、`robots.txt` 和 `sitemap.xml` 中的绝对 URL。部署前建议填成最终生产域名。

## 部署到 Vercel

1. 将项目推送到 GitHub。
2. 在 Vercel 中 Import Project。
3. Framework Preset 选择 Next.js。
4. Build Command 使用 `npm run build`。
5. 在 Environment Variables 中设置 `NEXT_PUBLIC_SITE_URL`。
6. 部署完成后访问 `/recipe-oracle`。

## 部署到 Netlify

1. 将项目推送到 GitHub。
2. 在 Netlify 中 Add new site，选择 Import an existing project。
3. Framework 选择 Next.js。
4. Build Command 使用 `npm run build`。
5. 在 Environment variables 中设置 `NEXT_PUBLIC_SITE_URL`。
6. 部署完成后访问 `/recipe-oracle`。

## 项目结构

```text
app/recipe-oracle/page.tsx              页面级 SEO 和路由入口
components/recipe-oracle/               三步流程 UI、菜品数量调整、筛选和分享交互
data/recipe-oracle.ts                   本地食材、成品菜、口味/用时标签和菜谱步骤数据
lib/recipe-oracle.ts                    随机食材、按槽位校验、偏好筛选、短期记忆和菜单生成逻辑
lib/site.ts                             站点 URL 工具
public/recipe-oracle-og.png             社交平台分享图
tsconfig.json                           TypeScript 配置和 @/* 路径别名
```

## 后续扩展方向

- 内容扩展：继续增加每类食材的成品菜池、步骤模板和部位细分。
- 体验增强：增加忌口筛选、收藏、吃过记录和生成分享图。
- 长期运营：接入 Supabase/Postgres 存投稿内容，增加审核状态和多人投票房间。
