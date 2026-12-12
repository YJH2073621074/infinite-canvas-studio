---
name: 星流画布
colors:
  primary: "#0b57d0"
  on-primary: "#ffffff"
  primary-container: "#d3e3fd"
  on-primary-container: "#041e49"
  surface: "#ffffff"
  surface-dim: "#f8f9fa"
  surface-container: "#f0f4f9"
  surface-container-high: "#e9eef6"
  on-surface: "#1f1f1f"
  on-surface-variant: "#444746"
  outline: "#747775"
  outline-variant: "#c4c7c5"
  error: "#b3261e"
  success: "#146c2e"
---

# Design System: 星流画布（Google 风格）

## Overview

星流画布是一款桌面端无限画布创作工具：节点式组织灵感便签、文本生成、图片生成与结果预览，通过 OpenAI 兼容中转 API 在本地完成生成。视觉方向取 Google Material 3：干净留白、白色表面、单一 Google 蓝主色、克制动效，让画布内容本身成为主角。默认浅色主题，深色主题保留为可切换选项。原版的深底紫渐变风格（紫色主色、渐变按钮、发光连线）是典型的“AI 味”视觉，本系统明确不要。

## Colors

- Primary：Google 蓝 `#0b57d0`，只用于主按钮、选中态、连线、焦点环。深色模式用 `#a8c7fa`，按钮文字为深蓝 `#062e6f`。
- Surface：页面底 `#f8f9fa`，卡片与浮层纯白 `#ffffff`，次级表面 `#f0f4f9`，输入框底 `#f0f4f9`。深色模式底 `#131314`、表面 `#1e1f20`。
- Text：主文字 `#1f1f1f`，次要 `#444746`，弱化 `#747775`。正文与次要文字对比度 ≥ 4.5:1。
- Outline：`#c4c7c5` 用于分隔与输入框边框；结构性边框只用在分隔线、输入框与选中态，装饰性边框一律改用阴影。
- Functional：成功 `#146c2e`，错误 `#b3261e`，警告沿用错误色系。状态只用在真正的状态语义上。
- Do not：不使用紫色渐变、彩色描边、多色强调；单主导色，图标脱色后仍可辨。

## Typography

- 字体栈：`"Google Sans", Roboto, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`；只用一族无衬线字体，数字用 `font-variant-numeric: tabular-nums`。
- 字号只用三档：标题 14px/500、 body 13–14px/400、辅助 11–12px/400；页面主标题（设置弹窗 h2）22px/500 例外。
- 标题紧凑（letter-spacing -0.01em），正文行高 1.6，UI 标签用 sentence case，不用全大写微标签。

## Layout

- 桌面优先，画布全屏；浮层（项目信息、视图切换、工具栏、缩放控制）贴边排列，留 18px 安全边距。
- 节点卡片宽度 290–320px，内容优先；弹窗最大 780px，居中。
- 8px 基准网格；卡片内边距 12px；浮层组间距 7px。

## Elevation & Depth

- 深度用阴影表达，不用装饰性边框。浮层用 better-ui 三层 shadow-border（light：`0 0 0 1px oklch(0 0 0/0.06), 0 1px 2px -1px oklch(0 0 0/0.06), 0 2px 4px oklch(0 0 0/0.04)`），并保留 `border: 1px solid transparent` 供 forced-colors 模式。
- 选中节点：2px 主色描边环 + 轻阴影；连线无发光、无投影。
- 深色模式用单层白环阴影（0.08）。

## Shapes

- 同心圆角（outer = inner + padding + border）：节点卡片 16px、内层元素 12px、弹窗 28px、主按钮全圆角（999px）、输入框 8px、图标按钮 12px。
- 图片 1px inset 纯黑/白描边（light `oklch(0 0 0/0.1)`，dark `oklch(1 0 0/0.1)`），禁用带色中性色。

## Motion

- 交互过渡 140–240ms，`cubic-bezier(0.2, 0, 0, 1)`，只动 `transform` / `opacity`，不用 `transition: all`。
- 弹窗与菜单 150–180ms 淡入上浮；连线预览虚线流动 600ms；加载用旋转 spinner。
- 尊重 `prefers-reduced-motion`：全部动画与过渡关闭。

## Voice & Content

- 直接、面向用户：按钮写动作（“开始生成”“保存并返回画布”），状态写结果（“已完成”“生成失败”）。
- 不用“无缝”“赋能”“焕新”等填充词；标题不用 `<br><em>` 斜体拆分；不用装饰性编号（“01”）、假 LIVE 提示与 eyebrow。

## Components

- Buttons：主按钮实心主色、白字、全圆角、最小高 40px；次按钮描边（outline-variant）；图标按钮 40×40px，hover 态为 surface-container 背景；hover 样式只在 `@media (hover: hover)` 内；触屏加 `-webkit-tap-highlight-color: transparent`。
- Cards（节点）：白底、16px 圆角、shadow-border；头部 56px，图标 32px 圆角 8px 的 tonal 色块（primary-container 底 + 主色图标）；选中态主色环。
- Navigation（工具栏）：左侧竖向 dock，白底 pill（16px 圆角），主操作为实心主色圆形按钮；其余图标按钮默认态无边框。
- Inputs & Forms：描边输入框（outline-variant，8px 圆角，高 42px），焦点时 2px 主色描边环；下拉框同款；textarea 无边框配 surface-container 底。
- Dialogs：设置弹窗与图片预览均为模态，28px/18px 圆角，`overscroll-behavior: contain`，Esc 与点击背景关闭，焦点进出可达。
- Toast：底部居中深色 pill，白字，3.2s 自动消失，`role="status"`。

## Do's and Don'ts

- Do：留白、单主色、清晰层级、48px 级点击目标（图标按钮 40px 为紧凑工具栏例外，但不小于 32px）、对比度达标。
- Don't：紫色渐变、发光、装饰徽章、卡中卡、按钮墙、装饰编号、过度动效。
