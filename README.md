# MyWeb · 510 的个人空间

[访问网站](https://wyl-510-www.github.io/MyWeb/) · [作品集](https://wyl-510-www.github.io/MyWeb/portfolio.html) · [学习笔记](https://wyl-510-www.github.io/MyWeb/notes.html) · [生活记录](https://wyl-510-www.github.io/MyWeb/life.html) · [关于我](https://wyl-510-www.github.io/MyWeb/about.html)

在这里展示做过的项目，整理开发笔记，也用照片和文字记录日常。

## 日常更新

在 GitHub 网页上或本地修改下表中的源文件。提交到 `Mvp` 后，[MyWeb 工作流](https://github.com/Wyl-510-www/MyWeb/actions/workflows/pages.yml)会自动构建、检查、发布，再访问正式站验证新版本。其他分支只运行检查。文章详情、列表 JSON 和 `dist/` 由构建生成，无需提交。

| 想更新的内容 | 编辑位置 | 写法 |
| --- | --- | --- |
| 学习笔记 | [content/notes/](content/notes/) | 每篇一个 `.md`，例如 [sdd.md](content/notes/sdd.md) |
| 生活记录 | [content/life/](content/life/) | 每篇一个 `.md`，日期可以只写到月 |
| 生活照片 | [assets/images/life/](assets/images/life/) | 放在与文章文件名同名的目录，第一张作为封面 |
| 作品集 | [content/projects.yml](content/projects.yml) | 每个项目一项，顺序就是展示顺序 |
| 首页、个人介绍 | [index.html](index.html)、[about.html](about.html) | 保留公共区域的注释标记 |

### 写一篇笔记

在 `content/notes/` 新建 `first-note.md`。文件名决定详情页地址，发布后改名会改变链接。

```markdown
---
title: "用标签整理学习笔记"
date: "2026-10-01"
tags: [JavaScript, 前端]
description: "记录如何根据选中的标签筛选文章列表。"
---

## 筛选思路

点击标签后，保留标签数组中包含该标签的文章。
```

页面会显示一次文章标题，正文从 `##` 开始即可。可用 `[回到筛选思路](#筛选思路)` 跳转到小节。标题和日期必填，其他字段可以省略。可手写 `readingTime: "2 分钟"` 覆盖估算值。文章按日期从新到旧排列，同日按文件名排列。

### 发一组照片

例如把 `01.webp` 和 `02.jpg` 上传到 `assets/images/life/weekend/`，然后新建 `content/life/weekend.md`。也可以在一次提交里放入图片和文章。

```markdown
---
title: "周末散步"
date: "2026-10"
tags: [日常]
---

路过一排刚变黄的银杏树。
```

省略 `images` 时，自动读取同名目录内的 JPG、JPEG、PNG、WebP、AVIF 和 GIF，按文件名排序。有照片时可省略正文。需要指定图片或顺序时，按[生日记录](content/life/birthday-23.md)的写法在头部填写 `images`，路径相对详情页，例如 `../assets/images/life/weekend/02.jpg`。已有 `images` 的文章会继续按原列表展示，改成自动收图时需移除整个字段。`images: []` 表示仅展示文字。

这是公开仓库。请只上传愿意公开的文件，上传前检查照片中的位置和隐私信息。笔记会保留“查看源文件”链接。

### 更新项目

在 [projects.yml](content/projects.yml) 中复制一项并修改。下面是最简示例。

```yaml
- title: 学习笔记整理工具
  tags: [JavaScript, Markdown]
  description: 按日期和标签整理本地笔记，生成可检索的目录。
  status: 进行中
```

有公开地址时填写 `url`，可用 `linkText` 自定义链接文字。没有公开地址时省略 `url`。使用 `highlight` 可将一个指定标签标成黄色。

## 在本机预览或检查

使用 Node.js 24 和 npm。通过 GitHub 网页改稿时，可以跳过本节。

```bash
git clone https://github.com/Wyl-510-www/MyWeb.git
cd MyWeb
npm ci
npm run preview
```

打开 [本地预览](http://127.0.0.1:8000/MyWeb/)。预览命令先构建再启动本地服务。继续改稿后在另一终端执行 `npm run build`，刷新即可。按 Ctrl+C 停止服务。

```bash
npx playwright-core install --only-shell chromium
npm run check
```

`npm run check` 会重新构建，检查内容、站内引用和多种宽度下的实际布局。首次安装浏览器后可重复使用。云端还会执行依赖审计。外部链接每周单独巡检。查看[部署和排错指南](DEPLOYMENT.md)了解失败截图、手动重试和回滚。

## 实现与许可

站点使用 HTML、CSS 和原生 JavaScript。[构建脚本](scripts/build.js)用 js-yaml 读取文章信息，用 marked 渲染 Markdown。[公共布局](scripts/layout.js)生成导航、页脚、标题、摘要和分享信息。[笔记列表](scripts/notes-filter.js)和[生活记录列表](scripts/life-filter.js)在浏览器中完成标签筛选。

本项目基于 [Esther Design System](https://github.com/esthersjw/esther-design-system) 构建，遵循 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 许可证。
