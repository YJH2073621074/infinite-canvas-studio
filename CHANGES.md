# 星流画布 · Google 风格优化改动说明

来源：GitHub `YJH2073621074/infinite-canvas-studio`（两提交版本，2026-07-28），按 2026-12-12 定稿的 Google 设计工作流优化，仅桌面网页端。
新版设计系统见 `DESIGN.md`（Material 3 token + better-ui 数值）。

## 改了什么

### 视觉方向：深底紫 → Google Material 3 浅色
- 默认主题由深色 `#08080a` 改为浅色 `#f8f9fa`；深色主题保留，首次打开跟随系统 `prefers-color-scheme`，右上角开关可切换。
- 主色由紫色 `#8b7cff / #6957f5` 改为单一 Google 蓝 `#0b57d0`（深色模式 `#a8c7fa`）。
- 删掉全部紫色渐变：品牌标志、生成按钮、空状态背景、连线发光全部改为纯色；唯一保留的渐变是图片预览区的棋盘格（透明度指示，非装饰）。
- 字体栈改为 `"Google Sans", Roboto, "PingFang SC", "Microsoft YaHei", system-ui`，并通过 Google Fonts 加载 Roboto（400/500/700）；字号收敛为 14 / 13 / 12 / 11 四档正文以内。

### 表面与形状（better-ui 数值）
- 装饰性边框全部改为阴影：浮层与节点卡片用三层 shadow-border，并保留 `border: 1px solid transparent` 供 forced-colors 模式。
- 同心圆角：节点卡片 16px、内层 12px、设置弹窗 28px、主按钮全圆角、输入框 8px、图标按钮 12px。
- 选中节点由紫色光晕改为 2px 主色描边环；连线由紫色发光线改为 2px 纯色蓝线。
- 图片描边改为 1px inset 纯黑/白（light `oklch(0 0 0/0.1)`，dark `oklch(1 0 0/0.1)`）。
- 图标按钮 40×40px（工具栏内 32px），hover 样式全部收进 `@media (hover: hover)`，加 `-webkit-tap-highlight-color: transparent`。

### 文案与细节
- 删掉设置弹窗里装饰性的“01”编号；安全提示由绿边框卡片改为 tonal 浅底容器。
- 项目信息条新增节点计数（“未命名项目 · 3 个节点 · 刚刚保存”）。
- Toast 改为深色全圆角 pill；次按钮文字改为 Google 蓝；模型候选改为 pill 形。

### 无障碍（Modern Web Guidance 的 dark-mode / accessibility 指南）
- `<meta name="color-scheme" content="light dark">` + `:root` 声明，避免主题闪烁；`accent-color` 跟随主色。
- 全站焦点可见：2px 主色描边环；弹窗 `overscroll-behavior: contain`；`prefers-reduced-motion` 时关闭全部动画与过渡。
- 对比度实测（WCAG AA 要求 4.5:1）：白字/蓝底 6.39:1、正文/底 15.64:1、次要文字/白 9.39:1、深色按钮文字 7.50:1。

## 没改什么
- 全部功能原样保留：平移缩放、节点拖拽/增删、端口连线、生成图片/文本、结果预览、撤销重做、导入导出、自动整理、中转 API 本地代理、模型识别、深浅主题切换。
- 未新增任何大功能，只加了节点计数这一处小改进。

## 为什么这样改
- 原版是典型的“AI 味”界面：深底 + 紫渐变 + 发光，在画布工具里会抢内容本身的视觉焦点；Google 风格把画布还给内容，工具退到背景里。
- 单主导色符合 Google 图标与品牌规范（识别更快、层级更清晰）；浅色默认符合 Google 工具类产品（Docs / Drive / AI Studio）的惯例。

## 验收结果
- `npm install`：66 个包安装成功。
- `npm run build`：一次通过，`dist/index.html` 0.93 kB、`index.css` 18.66 kB、`index.js` 182.64 kB（gzip 58.36 kB）。
- 生产服务器 `node server.mjs`：首页返回 200；`/api/relay` 对空地址返回正确校验错误 JSON。
- 静态核查：源码与构建产物中无紫色残留；全部 `:hover` 均在 `@media (hover: hover)` 内；焦点环、reduced-motion、`color-scheme` 均已落实。
- **未验证**：真实浏览器渲染截图。本机无 Chrome/Chromium，Playwright 浏览器下载被 CDN 拦截（`playwright.azureedge.net` 返回 403），无法做桌面端视觉截图验收；建议 Matt 在自己电脑上 `npm run dev` 后肉眼确认一遍。

## 如何运行
```bash
cd ~/workspace/projects/infinite-canvas-optimize
npm install   # 已装好，可跳过
npm run dev   # 开发：http://127.0.0.1:4173
# 或
npm run build && npm start   # 生产
```

## 注意
- 本目录代码为基于原仓库源码重写后的优化版，**未推送到 GitHub**；原仓库 `YJH2073621074/infinite-canvas-studio` 未做任何改动。
- 原仓库内容在处理时触发过一次执行风险检查，因此本次未直接运行原仓库的脚本，优化版为重新撰写的文件；构建与运行验证均针对本目录的新文件。
