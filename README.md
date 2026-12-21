# MyWeb · 510 的个人空间

**[访问我的网站](https://wyl-510-www.github.io/MyWeb/index.html)**

我在这里展示做过的项目，整理开发过程中学到的东西，也用照片和文字记录日常。

| 栏目 | 可以看到什么 |
| --- | --- |
| [作品集](https://wyl-510-www.github.io/MyWeb/portfolio.html) | 从豆绘小屋、Desktop Lena 到 PaperMind，以及围绕 AI Agent 长期记忆开展的项目 |
| [学习笔记](https://wyl-510-www.github.io/MyWeb/notes.html) | 按标签浏览技术文章，例如[规范驱动开发工作流](https://wyl-510-www.github.io/MyWeb/notes/sdd.html) |
| [生活记录](https://wyl-510-www.github.io/MyWeb/life.html) | 按标签翻阅图文随笔，例如[23 岁，生日快乐](https://wyl-510-www.github.io/MyWeb/life/birthday-23.html) |
| [关于我](https://wyl-510-www.github.io/MyWeb/about.html) | 个人简介、核心技能和联系方式 |

## 开发指南

### 本地预览

仓库已包含生成好的文章页面和列表数据。只想浏览网站时，安装 Git 和 Python 3 即可。

```bash
git clone https://github.com/Wyl-510-www/MyWeb.git
cd MyWeb
python3 -m http.server 8000 --bind 127.0.0.1
```

打开 `http://127.0.0.1:8000/`（仅供本地调试）。笔记和生活记录通过 `fetch` 读取 JSON，直接双击 HTML 文件可能导致列表为空。

## 更新网站

首页、作品集和个人介绍直接编辑 [index.html](index.html)、[portfolio.html](https://wyl-510-www.github.io/MyWeb/portfolio.html) 和 [about.html](https://wyl-510-www.github.io/MyWeb/about.html)。笔记和生活记录使用 Markdown 编写，由 Node.js 脚本生成静态页面。

### 写一篇笔记

在 `content/notes/` 下新建 `first-note.md`。文件名决定详情页地址，发布后改名会改变链接。

```markdown
---
title: "用标签整理学习笔记"
date: "2026-10-01"
tags: [JavaScript, 前端]
description: "记录如何根据选中的标签筛选文章列表。"
readingTime: "2 分钟"
---

## 筛选思路

点击标签后，保留标签数组中包含该标签的文章。
```

写生活记录时，把文件放在 `content/life/`，可在顶部增加 `images` 数组。图片路径相对于生成后的详情页填写，示例见[生日记录源文件](content/life/birthday-23.md)。

### 构建与检查

使用 Node.js 22 和 npm，在仓库根目录运行以下命令。首次安装或锁文件更新后运行 `npm ci`，日常改稿只需重新构建。

```bash
npm ci
npm run build
```

| 单独构建 | Markdown 来源 | 详情页 | 列表数据 |
| --- | --- | --- | --- |
| `npm run build:notes` | `content/notes/` | `notes/*.html` | [notes-data.json](notes-data.json) |
| `npm run build:life` | `content/life/` | `life/*.html` | [life-data.json](life-data.json) |

刷新本地列表页，点击新标签，确认能打开文章并看到正文和配图。上面的示例会生成 `notes/first-note.html`。提交时一并检查源文件、图片、详情页和 JSON 的变更，避免下次构建覆盖手工修改的内容。

### 维护全站导航、页脚和页面描述

[公共布局脚本](scripts/layout.js) 生成导航、页脚、标题、摘要和分享信息。只改公共布局时运行 `npm run build:layout`，再运行 `npm test` 检查页面。两条命令也可直接用 `node scripts/layout.js` 和 `node --test tests/site.test.js` 执行，无需安装依赖。

编辑 HTML 时保留 `site:head`、`site:nav` 和 `site:footer` 注释标记。下次构建会覆盖标记内的内容。文章描述取自 Markdown 的 `description`。修改 Markdown 后运行 `npm run build`，一并提交生成的页面与索引。

[404 页面](404.html) 的链接基于 GitHub Pages 的 `/MyWeb/` 路径。发布后可用不存在的多级路径检查返回首页功能。

## 实现与许可

网站使用 HTML、CSS 和原生 JavaScript。[笔记构建脚本](scripts/build-notes.js)和[生活记录构建脚本](scripts/build-life.js)用 gray-matter 读取文章元数据，用 marked 将 Markdown 转成 HTML。[笔记列表](scripts/notes-filter.js)和[生活记录列表](scripts/life-filter.js)在浏览器中完成标签筛选。

本项目基于 [Esther Design System](https://github.com/esthersjw/esther-design-system) 构建，遵循 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 许可证。
