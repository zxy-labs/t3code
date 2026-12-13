---
version: "DESIGN.md Pro"
name: 九大品牌融合设计系统（中文规范版）
description: "融合 OpenAI、Anthropic、Claude、Cursor、Apple、DeepSeek、xAI、Gemini 与 Meta 九大品牌核心设计基因的统一界面设计系统。以 Anthropic/Claude/Cursor 的暖象牙纸白（#FAF9F5）与 xAI/DeepSeek/Apple 的深炭墨层（#0E0F11）构成双极底色；保留 OpenAI/Meta 的墨黑克制主操作与稀缺星火赤陶主强调（#D95B38，融合 Cursor 橙与 Claude 陶红），以精密钴蓝（#2E66E6，融合 Apple/DeepSeek/Meta/Gemini）专职链接与发送；采用「粗无衬线 + 衬线 + 等宽」三声部字体与 1px 细描边零噪点层级，并融合 Gemini/DeepSeek 柔光浮起输入坞与 Cursor 五色粉彩 AI 时间轴。"

colors:
  # 浅色模式表面层级（融合 Anthropic #FAF9F5、Cursor #F7F7F4、Claude #EFE9DE、Apple #F5F5F7）
  canvas-light: "#faf9f5"
  surface-soft-light: "#f5f4ed"
  surface-card-light: "#ffffff"
  surface-oat-light: "#ebe7dc"
  surface-glass-light: "#ebf2f9"
  hairline-light: "#e2dfd5"
  hairline-strong-light: "#c8c4b8"

  # 深色模式表面层级（融合 xAI #0A0A0A、DeepSeek Harness #0A0A0A、Claude #181715、Apple #272729）
  canvas-dark: "#0e0f11"
  surface-soft-dark: "#16171b"
  surface-card-dark: "#1d1f25"
  surface-raised-dark: "#252830"
  surface-glass-dark: "rgba(30, 41, 58, 0.72)"
  hairline-dark: "#272a32"
  hairline-strong-dark: "#3a3e49"

  # 品牌与主操作双锚（OpenAI 墨黑主操 + Cursor/Claude 星火赤陶 + Apple/DeepSeek/Meta/Gemini 精密钴蓝）
  primary-ink-light: "#141413"
  on-primary-ink-light: "#faf9f5"
  primary-ink-dark: "#faf9f5"
  on-primary-ink-dark: "#0e0f11"

  brand-ember: "#d95b38"
  brand-ember-active: "#b94627"
  on-brand-ember: "#ffffff"

  action-blue-light: "#2e66e6"
  action-blue-dark: "#5b8eff"
  sky-pill: "#9dd2ff"
  on-sky-pill: "#0e0f11"
  sky-glow-light: "#c2e2fd"
  sky-glow-dark: "#254163"

  # 文字层级
  ink-light: "#141413"
  body-light: "#3d3d3a"
  muted-light: "#6c6a64"
  faint-light: "#9a978e"

  ink-dark: "#f5f5f2"
  body-dark: "#d0d2d8"
  muted-dark: "#8b8f99"
  faint-dark: "#5d616b"

  # AI 智能体执行时间轴粉彩（源自 Cursor，仅限 Agent 执行轨迹）
  timeline-thinking: "#dfa88f"
  timeline-grep: "#9fc9a2"
  timeline-read: "#9fbbe0"
  timeline-edit: "#c0a8dd"
  timeline-done: "#c08532"

  # 语义状态（融合 Claude / Meta / Cursor）
  semantic-success: "#1f8a65"
  semantic-warning: "#d49417"
  semantic-error: "#cf2d56"
  semantic-info: "#2e66e6"

typography:
  display-editorial:
    fontFamily: "Georgia, 'Noto Serif SC', 'Songti SC', serif"
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -1.2px
  statement-sans:
    fontFamily: "'PingFang SC', 'Inter', -apple-system, BlinkMacSystemFont, 'Microsoft YaHei UI', sans-serif"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.24
    letterSpacing: -0.64px
    fontFeature: "calt, liga"
  statement-serif:
    fontFamily: "Georgia, 'Noto Serif SC', 'Songti SC', serif"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 1.24
    letterSpacing: -0.32px
  heading-l:
    fontFamily: "'PingFang SC', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.28
    letterSpacing: -0.36px
  heading-m:
    fontFamily: "'PingFang SC', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.18px
  body-lg:
    fontFamily: "'PingFang SC', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.60
    letterSpacing: -0.12px
  body-md:
    fontFamily: "'PingFang SC', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0
  label:
    fontFamily: "'PingFang SC', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: 13.5px
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: 0
  eyebrow-mono:
    fontFamily: "'JetBrains Mono', 'SF Mono', ui-monospace, monospace"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 1.2px
    textTransform: uppercase
  code:
    fontFamily: "'JetBrains Mono', 'SF Mono', ui-monospace, monospace"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0
    fontFeature: "tnum"

rounded:
  none: 0px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  prompt: 28px
  pill: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 32px
  section-sm: 48px
  section: 80px

components:
  button-primary-ink:
    backgroundColor: "{colors.primary-ink-light}"
    textColor: "{colors.on-primary-ink-light}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 20px
    height: 40px
  button-primary-ember:
    backgroundColor: "{colors.brand-ember}"
    textColor: "{colors.on-brand-ember}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 20px
    height: 40px
  button-secondary-oat:
    backgroundColor: "{colors.surface-oat-light}"
    textColor: "{colors.ink-light}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 18px
    height: 38px
  button-outline:
    backgroundColor: transparent
    textColor: "{colors.ink-light}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 18px
    height: 40px
  button-sky-pill:
    backgroundColor: "{colors.sky-pill}"
    textColor: "{colors.on-sky-pill}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 16px
    height: 36px
  button-send-circle:
    backgroundColor: "{colors.action-blue-light}"
    textColor: "{colors.on-brand-ember}"
    rounded: "{rounded.pill}"
    size: 36px
  prompt-dock:
    backgroundColor: "{colors.surface-card-light}"
    textColor: "{colors.ink-light}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.prompt}"
    padding: 14px 16px 12px 20px
  thinking-chip-active:
    backgroundColor: "{colors.surface-glass-light}"
    textColor: "{colors.action-blue-light}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 12px
    height: 32px
  content-card:
    backgroundColor: "{colors.surface-card-light}"
    textColor: "{colors.ink-light}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 20px
  oat-panel:
    backgroundColor: "{colors.surface-soft-light}"
    textColor: "{colors.ink-light}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 24px
  dark-framing-band:
    backgroundColor: "{colors.canvas-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 24px
  text-input:
    backgroundColor: "{colors.surface-card-light}"
    textColor: "{colors.ink-light}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 38px
  timeline-pill-thinking:
    backgroundColor: "{colors.timeline-thinking}"
    textColor: "{colors.ink-light}"
    typography: "{typography.eyebrow-mono}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
  timeline-pill-grep:
    backgroundColor: "{colors.timeline-grep}"
    textColor: "{colors.ink-light}"
    typography: "{typography.eyebrow-mono}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
  timeline-pill-read:
    backgroundColor: "{colors.timeline-read}"
    textColor: "{colors.ink-light}"
    typography: "{typography.eyebrow-mono}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
  timeline-pill-edit:
    backgroundColor: "{colors.timeline-edit}"
    textColor: "{colors.ink-light}"
    typography: "{typography.eyebrow-mono}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
  timeline-pill-done:
    backgroundColor: "{colors.timeline-done}"
    textColor: "{colors.on-brand-ember}"
    typography: "{typography.eyebrow-mono}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
---

## 概述与九大品牌基因溯源

这份融合设计系统不是把九套规范简单堆砌，而是抽取每个品牌最不可替代的一条设计原则，重铸为一套高度克制、支持**暖象牙浅色 / 深炭墨深色**双模式的通用 AI 产品与桌面工具设计语言。

| 融合维度                | 吸收品牌                        | 提炼基因与落地规则                                                                     |
| ----------------------- | ------------------------------- | -------------------------------------------------------------------------------------- |
| 暖纸底色与燕麦层        | Anthropic + Claude + Cursor     | 浅色以暖象牙纸白 `#FAF9F5` 与燕麦浅面 `#F5F4ED` 取代刺眼纯白，长时阅读与编程不刺眼     |
| 深色极性反转层          | xAI + DeepSeek + Apple          | 深色以 `#0E0F11 → #252830` 四层炭墨与 `#272A32` 细描边承接代码区、终端与精选高亮块     |
| 墨黑主操 + 稀缺品牌强调 | OpenAI + Meta + Cursor + Claude | 日常主按钮保持墨黑 `#141413` 冷静克制；稀缺高意图 CTA 使用融合赤陶 `#D95B38`           |
| 蓝色交互与柔光氛围      | Apple + DeepSeek + Gemini       | 精密钴蓝 `#2E66E6` 专职链接、焦点环与发送按钮；天空微光 `#C2E2FD` 仅衬托浮起输入坞     |
| 三声部混排字体          | Anthropic + OpenAI + xAI        | 展示标题保持 400/500 负字距不死板加粗；支持「粗无衬线 + 衬线」引句；等宽负责眉标与代码 |
| 形态对比体系            | OpenAI + Cursor + Meta + Gemini | `9999px` 胶囊控件、`8px` 输入框、`12–16px` 卡片、`28px` 浮起输入坞，各司其职不混用     |
| 1px 细描边层级          | OpenAI + Cursor + Apple + xAI   | 全局以表面色差 + 1px 细描边立层级，仅对浮起输入坞与弹层施加极轻柔影                    |
| 智能体阶段轨迹          | Cursor + DeepSeek               | 保留五色粉彩胶囊专职 AI 执行时间轴，搭配浅蓝深度思考切换芯片                           |

**核心特征：**

- 浅色暖纸（`{colors.canvas-light}` `#FAF9F5`）与深色炭墨（`{colors.canvas-dark}` `#0E0F11`）天然成对，单套语义变量驱动双模式。
- 色彩克制：90% 界面保持中性纸灰与炭墨，仅在稀缺主 CTA（`{colors.brand-ember}`）、链接/发送（`{colors.action-blue-light}`）与 AI 轨迹胶囊中释放彩度。
- 大标题坚持 `400/500` 字重配合负字距，以尺度与字族反差取代粗暴加粗。
- 形态层级分明：胶囊控件负责高频点击，8px 矩形承接表单输入，12–16px 卡片承载内容，28px 浮起输入坞成为唯一焦点。

## 色彩系统

### 浅色表面层级（暖象牙纸感）

- **暖象牙主画布** (`{colors.canvas-light}` — `#FAF9F5`)：页面与对话主底色，融合 Anthropic 与 Claude 的编辑部纸张质感。
- **燕麦浅面** (`{colors.surface-soft-light}` — `#F5F4ED`)：侧栏、辅助容器与分区柔和底色。
- **纯白纸卡** (`{colors.surface-card-light}` — `#FFFFFF`)：核心内容卡与浮起输入坞，借微弱明度差脱离暖纸画布。
- **燕麦强面** (`{colors.surface-oat-light}` — `#EBE7DC`)：次级胶囊按钮、芯片与激活行背景。
- **冰蓝玻璃面** (`{colors.surface-glass-light}` — `#EBF2F9`)：源自 DeepSeek，用于「深度思考」等推理芯片激活底色。

### 深色表面层级（深炭墨四层）

- **炭墨主画布** (`{colors.canvas-dark}` — `#0E0F11`)：深色工作台与嵌入式暗色代码区底色。
- **深灰侧栏** (`{colors.surface-soft-dark}` — `#16171B`)：导航栏与工具栏层。
- **容器面** (`{colors.surface-card-dark}` — `#1D1F25`)：卡片、Diff 容器与代码块。
- **浮起层** (`{colors.surface-raised-dark}` — `#252830`)：浮起输入坞、激活标签与命令面板。

### 品牌强调与功能锚点

- **墨黑主操作** (`{colors.primary-ink-light}` `#141413` / 深色 `{colors.primary-ink-dark}` `#FAF9F5`)：默认高频确认与主要操作按钮。
- **星火赤陶** (`{colors.brand-ember}` `#D95B38`，按压 `#B94627`)：融合 Cursor 橙与 Claude 陶红，每屏仅限 1 处核心转化或启动动作。
- **精密钴蓝** (`{colors.action-blue-light}` `#2E66E6` / 深色 `#5B8EFF`)：链接文字、键盘焦点描边与圆形发送按钮。
- **天空微光与浅蓝胶囊** (`{colors.sky-pill}` `#9DD2FF` 配黑字 + `{colors.sky-glow-light}` `#C2E2FD`)：源自 Gemini，浅蓝登录/下载胶囊严格配深墨字，柔光仅作输入坞背景氛围。

### AI 智能体时间轴粉彩（仅限 Agent 工作轨迹）

- **思考 Thinking** (`#DFA88F`) · **检索 Grep** (`#9FC9A2`) · **阅读 Read** (`#9FBBE0`) · **编辑 Edit** (`#C0A8DD`) · **完成 Done** (`#C08532`，白字)。

## 字体与字阶

### 三声部字族组合

- **编辑展示衬线（Serif）**：`Georgia, "Noto Serif SC", "Songti SC", serif` — 负责首页主标题与引言句后半段，赋予品牌人文与出版感。
- **现代人文无衬线（Sans）**：`"PingFang SC", "Inter", -apple-system, BlinkMacSystemFont, "Microsoft YaHei UI", sans-serif` — 负责正文、界面控件与粗体引句。
- **精密技术等宽（Mono）**：`"JetBrains Mono", "SF Mono", ui-monospace, monospace` — 负责大写宽字距眉标、代码、Diff 行号与等宽统计数字（`tabular-nums`）。

### 字阶规范表

| Token                            | 字号   | 字重 | 行高 | 字距    | 适用场景                                    |
| -------------------------------- | ------ | ---- | ---- | ------- | ------------------------------------------- |
| `{typography.display-editorial}` | 48px   | 400  | 1.12 | -1.2px  | Hero 主展示标题（衬线体，绝不加粗）         |
| `{typography.statement-sans}`    | 32px   | 600  | 1.24 | -0.64px | 混排声明前半句（无衬线粗体引出）            |
| `{typography.statement-serif}`   | 32px   | 400  | 1.24 | -0.32px | 混排声明后半句（自然衔接衬线体）            |
| `{typography.heading-l}`         | 24px   | 600  | 1.28 | -0.36px | 主分区标题                                  |
| `{typography.heading-m}`         | 18px   | 600  | 1.35 | -0.18px | 卡片与面板标题                              |
| `{typography.body-lg}`           | 16px   | 400  | 1.60 | -0.12px | 对话正文、浮起输入坞文字                    |
| `{typography.body-md}`           | 14px   | 400  | 1.55 | 0       | 界面描述、设置说明、表格行                  |
| `{typography.label}`             | 13.5px | 500  | 1.0  | 0       | 按钮、标签与导航项（行高 1.0 保证垂直居中） |
| `{typography.eyebrow-mono}`      | 11px   | 500  | 1.35 | +1.2px  | 分区眉标、AI 时间轴阶段胶囊（大写等宽）     |
| `{typography.code}`              | 13px   | 400  | 1.55 | 0       | 代码块、命令行、路径与 `tnum` 数据指标      |

## 布局与间距

- **基础单位**：`4px`（`{spacing.xxs}`），完整标尺为 `4 / 8 / 12 / 16 / 20 / 24 / 32 / 48 / 80`。
- **模块内紧凑、模块间留白**：组件内部保持 `8–16px` 紧凑信息密度，卡片内边距 `20–24px`，大区块之间留出 `48–80px` 呼吸节奏。
- **双栏 / 三栏自适应**：常规内容最大宽度 `1200px`；桌面工作台沿用 `248px` 侧栏 + `720px` 居中阅读列；移动端收起侧栏为抽屉并保证触控目标 ≥ `44×44px`。

## 层级、阴影与圆角

### 1px 细描边主导层级

| 层级           | 处理方式                                                        | 适用场景                             |
| -------------- | --------------------------------------------------------------- | ------------------------------------ |
| 0 — 底层画布   | `{colors.canvas-light}` / `{colors.canvas-dark}`，无阴影        | 页面底板、文章阅读区                 |
| 1 — 平面容器   | 表面色差 + `1px` `{colors.hairline-*}`，无阴影                  | 内容卡片、燕麦面板、代码区           |
| 2 — 极性反转带 | 浅色页中嵌入 `#0E0F11` 深炭带（或深色页反白）                   | 精选方案卡、代码终端演示、页脚收束带 |
| 3 — 浮起输入坞 | `28px` 圆角 + `1px` 细描边 + 极轻双层柔影 + 底部 `12%` 天空微光 | 核心 AI Prompt 输入框、命令面板      |

### 圆角分级表

| Token              | 数值   | 用途                                          |
| ------------------ | ------ | --------------------------------------------- |
| `{rounded.xs}`     | 4px    | 键盘快捷键帽、微徽章                          |
| `{rounded.sm}`     | 8px    | 表单输入框、紧凑列表行                        |
| `{rounded.md}`     | 12px   | 标准内容卡片、代码块                          |
| `{rounded.lg}`     | 16px   | 燕麦大面板、深色极性反转带                    |
| `{rounded.prompt}` | 28px   | 浮起 AI 输入坞（全站唯一大圆角焦点）          |
| `{rounded.pill}`   | 9999px | 所有胶囊按钮、深度思考芯片、AI 时间轴阶段胶囊 |

## 核心组件规范

- **主操作按钮 (`button-primary-ink`)**：墨黑 `#141413` 填充、暖白文字、`40px` 高度、`9999px` 全胶囊。
- **品牌高亮按钮 (`button-primary-ember`)**：星火赤陶 `#D95B38` 填充、纯白文字、`40px` 全胶囊，每屏限用一次。
- **燕麦次级按钮 (`button-secondary-oat`)**：燕麦强面 `#EBE7DC` 填充、墨黑文字、`38px` 全胶囊。
- **浅蓝入口胶囊 (`button-sky-pill`)**：天空浅蓝 `#9DD2FF` 填充，必须配纯黑 `#0E0F11` 文字（绝不配白字）。
- **圆形发送键 (`button-send-circle`)**：`36×36px` 正圆，精密钴蓝 `#2E66E6` 填充配白色上箭头。
- **柔光浮起输入坞 (`prompt-dock`)**：`28px` 圆角白底卡，下方衬极轻天空微光，左下放「深度思考 / 联网搜索」胶囊芯片，右下锚定圆形发送键。
- **AI 阶段时间轴胶囊 (`timeline-pill-*`)**：五色粉彩 `9999px` 胶囊 + `11px` 宽字距等宽标签，只出现在 Agent 执行步骤中。

## 设计准则（Do / Don't）

### 应当遵循（Do）

- 浅色始终以暖象牙 `#FAF9F5` 打底，深色以炭墨 `#0E0F11` 打底，靠明度步阶与 1px 细描边分清层次。
- 让「胶囊按钮」与「12–16px 内容卡片」形成明确几何对比，把 `28px` 大圆角留给浮起输入坞。
- 主展示标题保持 `400/500` 字重与负字距，复杂声明可采用「无衬线粗体引句 + 衬线正文」混排。
- 星火赤陶 `#D95B38` 与天空微光 `#C2E2FD` 保持稀缺，确保页面一眼平静、焦点唯一。

### 避免踩坑（Don't）

- 不要在普通卡片、侧栏或按钮上叠加厚重投影，也不要用纯 `#FFFFFF` 铺满整张浅色画布。
- 不要把浅蓝 `#9DD2FF` 胶囊配白色文字，也不要把五色粉彩时间轴胶囊挪作常规按钮。
- 不要让同一视口出现两个以上星火赤陶 CTA，次要动作应退回墨黑、燕麦或描边按钮。
- 不要把 4px 尖角混入浮起输入坞，也不要把 9999px 全圆角套在多行内容卡片上。

## 响应式与迭代指南

- **断点**：移动端 `< 640px`（单列全宽、触控 ≥ 44px）、平板 `640–1024px`（双列与抽屉侧栏）、桌面 `1024–1440px`（标准工作台）、超宽 `> 1440px`（内容区上限 `1200px`）。
- **迭代原则**：新增任何组件或变体一律引用 `{colors.*}`、`{typography.*}`、`{rounded.*}` 与 `{spacing.*}`，禁止硬编码色值；每次新增控件同时校验暖纸浅色与炭墨深色两种模式的对比度与描边清晰度。
