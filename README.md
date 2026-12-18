# 纸间书屋

用 Astro、TypeScript 和 Tailwind CSS 生成的静态图书馆。每本书的脚本和样式只在打开这本书时加载。首页支持书名与作者搜索、分类、排序、收藏、最近阅读、列表与网格切换。收藏和历史保存在当前浏览器，书内阅读进度由各书自行管理。

## 加一本书

把可信的、UTF-8 编码的独立 `.html` 文件放进 [books/](books/)，例如 `books/小城故事.html`。不需要改首页或另写 JSON。项目根目录也支持直接放书，保留了两本样书的原始位置。请勿在两处放重复的文件。根目录的 `index.html`、`404.html` 和隐藏文件不入库。

- 开发预览运行时，添加、修改或移走文件后首页自动刷新，书页和封面路由同步更新。
- 线上书库及 GitHub 仓库均公开。确认内容适合公开后，将新增 HTML 推送到 `main`，GitHub Actions 自动构建并发布。
- 请使用自包含 HTML。样式、交互脚本、插图可以直接嵌在书内。单独的资源文件可放进 `public/`，从站点根路径引用，如 `/images/cover.webp`。导入时不会抓取远程资源或拷贝书籍旁边的依赖文件。
- 默认地址由文件名生成。中英文都支持，空格和标点转换为连字符。路径冲突会提示修正。发布后请保持文件名稳定，或在书内设置 `book:slug`。
- 书页脚本与书库同源运行。只收录自己信任的文件，发布前请检查正文、插图和私人链接是否适合公开。

## 本地使用

建议 Node.js 24 LTS。第一次拉取项目后运行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本机地址。通过 HTTP 浏览，避免直接双击构建产物。当前版本的 Astro 若将开发服务转入后台，可用 `npm run dev -- status` 查看状态，用 `npm run dev -- stop` 停止。

```sh
npm test
npm run check
npm run build
npm run preview
```

## 可选的书内信息

程序优先读取 `book:title`，其次为网页标题、首个 H1 和文件名。作者可用标准 author，简介可用 description。缺少封面时自动生成书名排版 SVG。未指定分类的书显示为“未分类”。以下标签均可省略，按需加入书籍自己的 head 即可。

```html
<title>小城故事 · 互动阅读</title>
<meta name="author" content="林溪">
<meta name="description" content="沿着老街，跟随三个家庭走过小城的春夏秋冬。">
<meta name="book:category" content="小说">
<meta name="book:aliases" content="小城故事集">
<meta name="book:slug" content="small-town">
<meta name="book:format" content="互动阅读">
<meta name="book:added" content="2026-12-16">
```

封面可通过 `book:cover`、`og:image`、`twitter:image` 或 `<img data-cover>` 指定。支持站点根路径、完整 HTTP(S) 地址或内嵌 PNG、JPEG、WebP、AVIF、GIF 的 base64 图片。若希望分享平台也能获取封面，请使用可公开访问的图片地址。默认排序参考文件修改时间，如要固定入库日期可填写 `book:added`。

已收录书籍的定制封面、简介、分类和入库日期保存在 [editions.ts](src/lib/editions.ts)。[books.ts](src/lib/books.ts) 负责把书内目录接到书架。《背叛》和《遥远的救世主》使用内嵌全文版，书架按原书目录显示章节和卷首、尾声。普通新书可直接打开并保留内部交互。若要从书库直接跳到某种新阅读器的特定章节，需要它提供对应的目录和跳转规则。

## 正式发布

Cloudflare Pages 项目名为 `zhijian-library`，地址为 [纸间书屋](https://zhijian-library-4xc.pages.dev/)。[发布工作流](.github/workflows/pages.yml) 在 `main` 收到推送时触发，也可以从 [GitHub Actions](https://github.com/JackkLau/interactive-library/actions/workflows/pages.yml) 手动运行。测试、类型检查和构建通过后，工作流使用 Wrangler 将 `dist/` 发布到现有 Pages 项目的生产分支。

发布步骤读取 GitHub Actions 仓库密钥 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`。令牌需要目标账户的 Pages Write 权限。更新令牌时请在 GitHub 的设置中替换密钥，勿写入源码或提交记录。

如需手动发布，运行 `npm run package:pages`，再将生成的 `zhijian-library.zip` 上传到同一 Pages 项目。

正式域名保存在 `.env.production` 的 `SITE_URL` 中。绑定自定义域名后请更新此值，重新构建并发布。提交前请检查 HTML 源文件，因为仓库和构建后的书页都可公开访问。

构建会输出首页、`books/<slug>/index.html`、缺省封面、`sitemap.xml`、`robots.txt` 和 `404.html`。每页保留原有标题和描述，自动补充缺失的元数据、Open Graph 和 Book JSON-LD，规范链接统一使用带末尾斜线的正式地址。部署时启用目录默认文档，失效链接返回 404。

[首页插图和样书封面的制作记录](ARTWORK.md)
