# MyWeb V1.3 发布和排错指南

[正式站](https://wyl-510-www.github.io/MyWeb/) · [运行记录](https://github.com/Wyl-510-www/MyWeb/actions/workflows/pages.yml) · [工作流文件](.github/workflows/pages.yml) · [内容更新指南](README.md)

## 一次发布经过哪些检查

| 触发条件 | 实际行为 |
| --- | --- |
| 其他分支有新提交、向 `Mvp` 提交拉取请求 | 运行检查，跳过发布 |
| 推送或合并到 `Mvp`，或在该分支手动运行默认工作流 | 通过检查后上传同一份 `dist/`，部署到 Pages，随后验证正式站 |
| 每周一 UTC 01:17（北京时间 09:17），或手动勾选“只检查外部链接” | 重新构建并检查站内外链接，跳过发布 |

1. **检查**。在 Ubuntu 和 Node.js 24 上按锁文件安装依赖。`npm audit --audit-level=moderate` 报告中危或更高级别问题时会停止发布。安装 Chromium 后执行 `npm run check`。
2. **构建与回归**。每次清空 `dist/`，生成静态页面、文章和两个 JSON 索引，复制前端资源、供读者查看的笔记源文件和提交号。检查文章与索引、元数据、项目和内部链接，再按索引遍历全部详情页、五个主页面及深层 404。浏览器使用 320、375、600、601 和 1280 像素五个宽度，检查导航、横向溢出、标题与顶栏间距、图片解码、标签筛选和键盘操作。使用本机字体并隔离外网。
3. **部署**。只有 `deploy` 作业拥有 Pages 写入和身份令牌权限。它直接使用已经过检查的构建产物。检查失败时正式站保留上一版。
4. **上线复核**。只读的 `smoke` 作业对比 [version.txt](https://wyl-510-www.github.io/MyWeb/version.txt) 与本次提交号，访问首页、两个列表索引、各栏最新详情及一个不存在的多级地址。后者应返回 HTTP 404 并提供绝对路径的回站链接。遇到缓存延迟会重试。此时部署已经完成，复核失败不会自动回滚。

外链巡检会合并重复地址，对网络错误、限流和服务端错误最多尝试三次。外站需要登录、限流或拒绝自动请求均可能导致检查失败，先用匿名窗口核实。外链巡检失败会在 Actions 留下失败记录，不阻止日常发布。

## 失败时先看哪一步

| 现象 | 处理 |
| --- | --- |
| 安装或审计失败 | 检查日志中的包名和版本，更新依赖或锁文件，再执行 `npm ci` 和完整检查 |
| 内容构建失败 | 打开日志指出的源文件，检查 YAML 缩进、有效日期、标题、图片列表及正文 |
| 站内引用报错 | 按日志中的来源页和地址确认文件已提交，大小写、锚点和路径正确。404 页使用 `/MyWeb/` 开头的站内地址 |
| 布局回归失败 | 在对应运行的 Artifacts 下载 `layout-failure`。截图文件名包含宽度和页面，保留 7 天 |
| 只有部署失败 | 确认 [Settings → Pages](https://github.com/Wyl-510-www/MyWeb/settings/pages) 中 Source 为 **GitHub Actions**，环境 `github-pages` 允许 `Mvp` 发布 |
| 上线复核失败 | 对照版本号和失败网址检查正式站。若已看到正确版本，可以在本次运行中重试失败作业 |

要重发最新版本，在 [MyWeb 工作流](https://github.com/Wyl-510-www/MyWeb/actions/workflows/pages.yml)选择 **Run workflow**，选 `Mvp`，保留默认选项。要回退一次内容修改，撤销对应源文件提交并推送到 `Mvp`，恢复的内容会重新检查和部署。保留工作流本身。不要把发布源改成分支根目录，源码中没有生成后的详情页和索引。

## 本机复现

使用 Node.js 24，在仓库根目录执行以下命令。Linux 首次安装浏览器可在 `install` 后加入 `--with-deps`。

```bash
npm ci
npm audit --audit-level=moderate
npx playwright-core install --only-shell chromium
npm run check
```

| 命令 | 用途 |
| --- | --- |
| `npm run preview` | 构建并启动只监听本机的 [预览服务](http://127.0.0.1:8000/MyWeb/) |
| `npm run build` | 从源文件重建 `dist/`。旧命令 `build:notes`、`build:life`、`build:layout` 也会完整重建 |
| `npm test` | 对已生成的产物运行 Node 测试 |
| `npm run check:links` | 离线检查已生成的站内页面、资源和锚点 |
| `npm run test:layout` | 在 Chromium 中对已构建站点进行布局及交互回归。可设置 `CHROMIUM_PATH` 指向本机 Chrome 可执行文件 |
| `npm run check:external` | 对已构建站点额外请求外部地址，需要联网 |
| `npm run smoke` | 访问正式站。设置 `GITHUB_SHA` 可要求线上版本与指定提交一致 |

[构建脚本](scripts/build.js)只复制允许发布的资源。新增浏览器脚本时将文件名加入复制列表。保留根页面和文章模板的 `site:head`、`site:nav`、`site:footer` 标记，以及作品集中的 `<!-- projects -->`。公共内容在 [layout.js](scripts/layout.js) 中维护。
