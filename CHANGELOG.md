# 项目变更记录

[维护说明](README.md) · [AI 接手指南](AI.md) · [Git 提交历史](https://github.com/erictonger/erictonger.github.io/commits/main/) · [GitHub Actions](https://github.com/erictonger/erictonger.github.io/actions)

按时间倒序保留重要决定和验证证据。提交历史保存逐行差异，本文记录变更原因、影响范围及 Git 之外的设置。

## 2026-12-24 · 路由转发与网络上线验收

新增 Routing & Switching 分类和[路由器转发实验](src/content/posts/router-forwarding/index.md)，用本地矢量图展示拓扑和递归路径，命令与路由表保留为文本。新增[网络上线验收](src/content/posts/network-acceptance-framework/index.md)，保留八张示意原图并生成响应式预览。两篇进入首页精选；验收和审批文章分别挂到对应工作经历，AI 网络运维文章缩短标题并放到对应项目简介后。

## 2026-12-23 · AI 网络运维助手

在 Network Automation 分栏新增[五项 AI 网络运维技能](src/content/posts/network-operations-ai-skills/index.md)，保留匿名场景图和证据判断规则。

## 2026-12-23 · Blog 图文卡片

全部文章与首页精选复用同一套图文卡片。顶栏和归档统一使用四个英文主题；新增文章必须填写一个主题和至少一个标签。归档可按主题或标签筛选，文章卡片保留日期、封面、亮点和圆角技术标签。

## 2026-12-23 · 博客入口与站内图片预览

顶栏在 Projects 后加入 Blog，并移除 About 入口，首页保留关于我。文章图片在当前页放大，点击空白或按 Esc 返回。工作经历的加粗信息在浅色模式用墨蓝、深色模式用浅蓝，与带下划线的文章链接区分。

## 2026-12-23 · 门店网络自动化交付

博客和首页精选新增[门店网络自动化交付平台](src/content/posts/network-delivery/index.md)，以虚构门店说明地址规划、多厂商开局、配置编排、异常恢复和业务验收。工作经历中的客户成功管理和网络管理平台研发分别链接到对应技术文章。

## 2026-12-23 · 新增客户成功系列

博客新增[客户成功平台设计](src/content/posts/customer-success-platform/index.md)和[标准服务执行手册](src/content/posts/customer-success-service-standards/index.md)，使用编号目录、站内互链和示意图。类型检查、静态构建和 20 项站点测试通过。

## 2026-12-23 · 首页与导航更新

首屏照片按屏幕宽度取景，导航改用更通透的玻璃样式。首页分别展示项目成果、精选博客、认证和奖项；认证和奖项同时保留独立页面。发布前运行类型检查、构建和站点测试，并通过 PR 校验后部署。

## 后续记录格式

在上方新增日期和变更标题，依次说明变更原因、受影响的文件或外部设置、验证结果、剩余工作与恢复方式。已发布的重大改动附提交或运行链接。不要写入原始聊天、密钥、临时鉴权链接或未公开资料。提交信息使用英文，只描述改动本身。
