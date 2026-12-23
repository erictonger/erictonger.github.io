# Eric Tong 的个人站点

[访问首页](https://erictonger.github.io/) · [技术文章](https://erictonger.github.io/posts/) · [发布记录](https://github.com/erictonger/erictonger.github.io/actions) · [AI 接手指南](AI.md) · [项目变更记录](CHANGELOG.md)

这是用 Astro 静态生成的个人作品集和技术博客。日常更新主要编辑 [首页数据](src/data/home.yaml) 和 [Markdown 文章](src/content/posts)。

**默认分支和生产发布分支均为 `main`，日常开发在 `eric-astro-blog` 分支进行。** 改动经 PR 检查通过后 squash 合并到 `main`，合并触发 GitHub Actions 自动部署到 [GitHub Pages](https://erictonger.github.io/)。仅在本地保存或提交不会更新线上站点。提交信息使用英文，保持简洁、只描述改动本身。详见 [分支与自动发布](#分支与自动发布)。

## 本地运行

在仓库根目录使用 [Node.js 24](.nvmrc) 和 npm。首次安装或锁文件发生变化时运行 `npm ci`。

```sh
node --version
npm ci
npm run dev
```

开发服务器支持热更新，默认地址为 <http://localhost:4321/>。端口已占用时查看终端输出，或运行 `npm run dev -- --port 4322`。

发布前按以下顺序检查。测试读取 `dist/`，因此每次改动后要先重新构建。

```sh
npm run check && npm run build && npm test
npm run preview
```

`npm run preview` 展示最近构建的静态页面。继续编辑时使用 `npm run dev`。

## 更新首页

在 [src/data/home.yaml](src/data/home.yaml) 修改相应字段即可。结构由 [src/data/site.ts](src/data/site.ts) 校验。

| 要更新的内容 | 字段 | 注意事项 |
| --- | --- | --- |
| 姓名、定位、页面标题和描述 | `name`、`role`、`title`、`description` | 标题和描述也用于分享预览 |
| 首屏和导航 | `hero`、`navigation` | 修改文案时保留现有锚点 ID |
| 工作经历 | `work` | 每段经历包含公司、职位、方向、时间和职责。用 `**数字**` 突出关键成果 |
| 精选博客 | `featuredPosts` | 填写文章目录名，顺序即展示顺序；封面、分类和亮点取自文章文件头 |
| 关于、认证和奖项 | `about`、`certifications`、`awards` | 首页和独立页面共用认证与奖项数据；认证图片放在 [public/certifications](public/certifications) |
| 项目成果 | `experience.projects` | `stack` 显示为圆角标签；有 `indexLabel` 的项目显示在玻璃索引中 |
| 联系方式 | `contact.links` | 只填写确认可公开的链接 |

首页依次展示工作经历、项目成果、精选博客、认证、奖项和关于我。顶栏 `navigation.label` 控制菜单用语，`title` 控制区块或独立页标题。路由由 [site.ts](src/data/site.ts) 按稳定的 `id` 映射，所以改文字不会改变跳转。文章归档由「全部文章」进入。

## 页面布局规范

布局参考 [Material 3 Canonical layout examples](https://m3.material.io/foundations/layout/canonical-examples/overview)。页面共用 [base.css](src/styles/base.css) 中的 `.wrap`、`.page-start`、`.layout-grid` 和 `--layout-*` 变量。

| 窗口宽度 | 页面边距 / 栏间距 | 区块间距 | 布局行为 |
| --- | --- | --- | --- |
| 小于 600 px | 16 / 16 px | 56 px | 卡片、筛选、首屏和正文单列；文章目录在正文前折叠 |
| 600–839 px | 24 / 24 px | 72 px | 卡片可并列两张，筛选同排；文章继续单栏阅读 |
| 840 px 起 | 32 / 32 px | 96 px | 首屏、经历和文章目录可以分栏；博客在卡片宽度足够时排三列 |

页面内容最大宽度为 1140 px，文章正文最多 760 px。首页精选和博客归档使用 Feed 网格，文章目录是正文的辅助栏。文章一直保留独立阅读页；浮动导航按自身内容宽度，在 920 px 起显示完整菜单。

## 更换首页照片

首页大图 [portrait.webp](src/assets/hero/portrait.webp) 与顶栏图标 [avatar.webp](src/assets/hero/avatar.webp) 独立维护。首页大图按原比例显示，边缘渐隐，宽屏在文字右侧，窄屏排在文字下方。

1. 把新照片放进仓库根目录的 `photos/`。这个目录已被 Git 忽略，原片请另行备份。推荐使用构图完整的竖图。
2. 在项目根目录执行以下命令，把文件名换成实际文件名。支持 JPEG、PNG、WebP，macOS 还支持 HEIC。若本机找不到 npm，参见 [本机 Node 环境](AI.md#原开发机的可选资源)。

   ```sh
   npm run hero:photo -- "photos/IMG_1403.HEIC"
   npm run dev -- --port 4322
   ```

3. 打开 <http://localhost:4322/>，检查宽屏和手机上都能看到原图的完整取景。修改 [home.yaml](src/data/home.yaml) 的 `hero.photo.alt` 描述新照片。
4. [转换脚本](scripts/hero-photo.mjs) 会覆盖固定路径的 WebP 并去掉原图元数据。整张 WebP 在公开仓库可见，发布前请检查画面内容。按下方流程检查并推送 `src/assets/hero/portrait.webp` 和修改过的配置即可。CI 无需原片。

仅更换顶栏图标时，运行以下命令，检查圆形取景后提交 `src/assets/hero/avatar.webp`。

```sh
npm run hero:photo -- --avatar "photos/IMG_3310.JPG"
```

## 发布一篇项目文章

1. 在 `src/content/posts/<slug>/index.md` 创建文章。建议用小写英文和连字符命名目录，目录名决定公开地址 `/posts/<slug>/`。参考 [监控生命周期管理](src/content/posts/monitoring-lifecycle/index.md) 或 [审批服务架构](src/content/posts/approval-service/index.md)。
2. 复制已有文章的 YAML 文件头，填写 `title`、`description`、`summary`、`date`、`category`、`tags` 和 `card`。在 [分类表](src/data/blog.ts) 中为 `category` 选择一个已有主题 ID，并填写 1–6 个具体技术或实践的英文标签。在 `card` 中填写亮点和本地封面。文章会自动进入相应主题；缺少分类、使用未知分类或遗漏标签会使构建失败。日期写明时区，页面按上海时区显示。未完成时加 `draft: true`。**未来日期不会阻止发布。**
3. 页面会根据文章标题生成唯一的 H1。正文从 `## 1. 背景` 开始，子标题用 `### 1.1 …`。章节编号手工维护，目录自动生成。修改标题时检查正文中的锚点链接。
4. 将可公开的原图放入 `public/posts/<slug>/images/`。参考现有文章的 `figure` 写法，用 `images/文件名` 引用本地原图，填写替代文字及实际宽高。不要保留飞书临时链接。
5. 发布前移除 `draft: true` 或改为 `false`，再构建并检查文章详情、图片和 [文章列表](https://erictonger.github.io/posts/)。文章会自动加入标签、搜索和 [RSS](https://erictonger.github.io/rss.xml)。

普通 Markdown 代码块自动提供复制按钮。[S017 子网规划](src/demos/ipam.mjs) 是门店交付文章的在线演示：同一个文件供编辑器、Sandpack 运行器、浏览器本地预览和计算测试使用。本地预览只在 Sandpack 未能启动时启用。

> 仓库是公开的。即使文章为草稿，已推送的源文件仍能从 GitHub 读取，`public/` 下的文件也会直接上线。含原始截图、临时凭证或内部资料的文档请留在本地 `import/` 或其他非公开位置。

## 分支与自动发布

仓库采用轻量 GitHub Flow：

- `main` 是默认分支和唯一生产分支，已开启分支保护：**必须通过 Pull Request 合并，且 PR 上的 `build` 检查（类型检查、构建、测试）通过**。仓库 owner 在紧急情况下可绕过保护，但事后要补验证。
- 日常开发在 `eric-astro-blog` 分支进行：本地改动并验证后推送，再开 `eric-astro-blog → main` 的 PR。
- 合并时选择 **Squash and merge**，PR 标题用英文、只描述改动本身，保证 `main` 历史每条记录干净。
- PR 上的工作流只运行 `build`（不部署）；合并进 `main` 后才运行 `build + deploy` 并发布到 [GitHub Pages](https://erictonger.github.io/)。

`github-pages` 环境仅允许 `main` 部署。在 Actions 中查看 **Publish Astro to GitHub Pages** 的 `deploy` 任务来确认发布结果。**Dependency Graph** 记录软件包依赖，出现在列表中不代表网站已发布。

| 操作 | 结果 |
| --- | --- |
| 推送 `eric-astro-blog` 并开 PR 到 `main` | 运行 `build` 检查，不发布；变绿后才可合并 |
| Squash 合并 PR 到 `main` | 自动安装依赖、检查类型、构建、测试，成功后上传并部署 `dist/` |
| 手动运行工作流 | 仅选择 `main` 时允许部署 |

以只修改首页数据为例，在开发分支上完成本地验证后推送并开 PR。

```sh
git checkout eric-astro-blog
git fetch origin && git rebase origin/main
npm run check && npm run build && npm test
git add -- src/data/home.yaml
git commit -m "Update home profile content"
git push origin eric-astro-blog
```

然后在 GitHub 上创建 `eric-astro-blog → main` 的 PR，等 `build` 变绿后 **Squash and merge**。在 [Actions](https://github.com/erictonger/erictonger.github.io/actions/workflows/deploy-site.yaml) 找到合并提交，确认 `build` 和 `deploy` 都成功，再打开公网地址检查。检查失败时不会上传本次构建。需要重新发布当前版本时，选择 **Publish Astro to GitHub Pages → Run workflow → main**。

> 合并后 squash 提交的 SHA 与开发分支不同。下次开发前先 `git fetch origin`，把 `main` 快进到最新，再将 `eric-astro-blog` 对齐到 `origin/main`。本机另有不入库的 `push.md` 记录完整日常闭环，仅供本地查看。

## 素材来源

顶栏使用 [Lucide](https://lucide.dev/) 图标，见 [ISC 许可](licenses/lucide.txt)。

首页标题的液态金属效果使用 [Paper Shaders](https://shaders.paper.design/liquid-metal)，见 [Apache 2.0 许可](licenses/paper-shaders-LICENSE.txt) 和 [NOTICE](licenses/paper-shaders-NOTICE.txt)。

首页底部的「字体与材质」可按文字位置试用字体与液态金属效果，选择仅保存到当前浏览器。要修改所有访客看到的默认值，编辑 [home-typography.ts](src/data/home-typography.ts) 中对应项的 `font` 和 `finish`；可用值列在同一个文件顶部。

左上角头像旁的「Eric Tong」对应 `homeTypeGroups.brand`，例如设为 `font: 'georgia'`。首屏大字「Hi, I'm Eric 👋」对应 `greeting`，顶栏菜单对应 `navigation`。如之前保存过同一项的浏览器设置，请在面板中恢复首页默认设置再查看。

分享封面中的地球图以 [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 公共领域地理数据绘制，连线为示意。
