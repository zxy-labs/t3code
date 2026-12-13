---
version: "DESIGN.md Pro"
name: OpenAI Codex Desktop
description: A native desktop multi-agent command center design system modeled on OpenAI's Codex desktop app. Unlike ChatGPT's pure monochrome chat shell or pure-black developer IDEs, Codex anchors on five cool smoked-graphite dark planes (and macOS alabaster-mist light planes) separated by 1px translucent hairlines and subtle top-edge specular highlights. A restrained Codex Cobalt (#5470ff) and secondary Violet (#8b75ff) establish unmistakable window identity for active agents, focus rings, and $skill tokens, while primary chrome remains calm neutral ink. Three-pane orchestration pairs a 248px repository-grouped thread sidebar, a 720px conversation stage with a floating 18px composer dock, and a 360px interactive diff review drawer with full-pill inspector tabs.

colors:
  # Dark mode surfaces (default desktop command center)
  canvas-dark: "#0d0f13"
  chrome-dark: "#12151b"
  chrome-glass-dark: "rgba(18, 21, 27, 0.84)"
  surface-dark: "#171b23"
  surface-raised-dark: "#1d222d"
  surface-hover-dark: "#242a38"
  surface-selected-dark: "#2a3142"

  # Light mode surfaces (native macOS alabaster mist)
  canvas-light: "#ffffff"
  chrome-light: "#f3f5f8"
  chrome-glass-light: "rgba(243, 245, 248, 0.86)"
  surface-light: "#f7f8fb"
  surface-raised-light: "#ffffff"
  surface-hover-light: "#eceff5"
  surface-selected-light: "#e4e8f2"

  # Brand & interactive identity (distinct from ChatGPT monochrome)
  accent-dark: "#5470ff"
  accent-hover-dark: "#6680ff"
  accent-soft-dark: "rgba(84, 112, 255, 0.14)"
  accent-border-dark: "rgba(116, 140, 255, 0.34)"
  accent-violet-dark: "#8b75ff"
  accent-violet-soft-dark: "rgba(139, 117, 255, 0.14)"
  cta-cobalt-dark: "#4b67fa"

  accent-light: "#3952e6"
  accent-hover-light: "#2e44cc"
  accent-soft-light: "rgba(57, 82, 230, 0.09)"
  accent-border-light: "rgba(57, 82, 230, 0.24)"
  accent-violet-light: "#6950e8"
  accent-violet-soft-light: "rgba(105, 80, 232, 0.09)"
  cta-cobalt-light: "#3952e6"
  on-cobalt: "#ffffff"

  # Monochrome primary action & ink hierarchy
  primary-dark: "#f2f4f8"
  on-primary-dark: "#0d0f13"
  ink-dark: "#f2f4f8"
  ink-secondary-dark: "#b4bccb"
  ink-muted-dark: "#7c8598"
  ink-faint-dark: "#565f72"

  primary-light: "#12151b"
  on-primary-light: "#ffffff"
  ink-light: "#101319"
  ink-secondary-light: "#475063"
  ink-muted-light: "#6e778a"
  ink-faint-light: "#9aa3b5"

  # Hairlines & specular borders
  hairline-dark: "rgba(255, 255, 255, 0.08)"
  hairline-strong-dark: "rgba(255, 255, 255, 0.15)"
  specular-dark: "rgba(255, 255, 255, 0.07)"
  hairline-light: "rgba(15, 23, 42, 0.09)"
  hairline-strong-light: "rgba(15, 23, 42, 0.16)"
  specular-light: "rgba(255, 255, 255, 0.90)"

  # Agent lifecycle & git diff semantics (dark)
  status-running-dark: "#5b7cff"
  status-running-soft-dark: "rgba(91, 124, 255, 0.15)"
  status-success-dark: "#34c77b"
  status-success-soft-dark: "rgba(52, 199, 123, 0.13)"
  status-warning-dark: "#f0a93b"
  status-warning-soft-dark: "rgba(240, 169, 59, 0.14)"
  status-danger-dark: "#f25c66"
  status-danger-soft-dark: "rgba(242, 92, 102, 0.13)"
  diff-add-bg-dark: "rgba(52, 199, 123, 0.11)"
  diff-add-gutter-dark: "rgba(52, 199, 123, 0.22)"
  diff-del-bg-dark: "rgba(242, 92, 102, 0.11)"
  diff-del-gutter-dark: "rgba(242, 92, 102, 0.22)"

  # Agent lifecycle & git diff semantics (light)
  status-running-light: "#3952e6"
  status-running-soft-light: "rgba(57, 82, 230, 0.10)"
  status-success-light: "#168a4e"
  status-success-soft-light: "rgba(22, 138, 78, 0.10)"
  status-warning-light: "#b8730b"
  status-warning-soft-light: "rgba(184, 115, 11, 0.11)"
  status-danger-light: "#d13440"
  status-danger-soft-light: "rgba(209, 52, 64, 0.10)"
  diff-add-bg-light: "rgba(22, 138, 78, 0.08)"
  diff-add-gutter-light: "rgba(22, 138, 78, 0.18)"
  diff-del-bg-light: "rgba(209, 52, 64, 0.08)"
  diff-del-gutter-light: "rgba(209, 52, 64, 0.18)"

  # Syntax highlighting (dark)
  syn-fg-dark: "#e7ebf3"
  syn-comment-dark: "#6d7689"
  syn-keyword-dark: "#b79cff"
  syn-string-dark: "#7ed9a4"
  syn-function-dark: "#8ab4ff"
  syn-type-dark: "#e8c589"
  syn-number-dark: "#f2a3c7"
  syn-operator-dark: "#9ea8bc"

  # Syntax highlighting (light)
  syn-fg-light: "#1b202b"
  syn-comment-light: "#7d8699"
  syn-keyword-light: "#6440b8"
  syn-string-light: "#1b7a47"
  syn-function-light: "#2952a3"
  syn-type-light: "#916216"
  syn-number-light: "#a83b73"
  syn-operator-light: "#525b6e"

typography:
  display:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter Variable', system-ui, sans-serif"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.20
    letterSpacing: -0.7px
    fontFeature: "calt, liga"
  heading-l:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter Variable', system-ui, sans-serif"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.30
    letterSpacing: -0.4px
    fontFeature: "calt, liga"
  heading-m:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.2px
    fontFeature: "calt, liga"
  heading-s:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.40
    letterSpacing: -0.1px
    fontFeature: "calt, liga"
  body-conversation:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.60
    letterSpacing: -0.08px
    fontFeature: "calt, liga"
  body-ui:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
    fontFeature: "calt, liga"
  chrome-row:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0
    fontFeature: "calt, liga"
  label:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', system-ui, sans-serif"
    fontSize: 12.5px
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: 0
    fontFeature: "calt, liga"
  meta-tabular:
    fontFamily: "OpenAI Sans, -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter Variable', system-ui, sans-serif"
    fontSize: 11.5px
    fontWeight: 500
    lineHeight: 1.30
    letterSpacing: 0
    fontFeature: "tnum, cv01"
  code-diff:
    fontFamily: "ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace"
    fontSize: 12.5px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0
    fontFeature: "tnum"
  code-inline:
    fontFamily: "ui-monospace, 'SF Mono', 'JetBrains Mono', Menlo, Consolas, monospace"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.40
    letterSpacing: 0
    fontFeature: "tnum"

rounded:
  none: 0px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 18px
  xl: 20px
  pill: 9999px
  full: 9999px

spacing:
  xxs: 4px
  xs: 6px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  xxl: 24px
  section-sm: 32px
  section: 48px
  topbar-height: 48px
  sidebar-width: 248px
  inspector-width: 360px
  conversation-max: 720px

components:
  window-titlebar:
    backgroundColor: "{colors.chrome-glass-dark}"
    textColor: "{colors.ink-secondary-dark}"
    typography: "{typography.chrome-row}"
    padding: 0 16px
    height: 48px
  sidebar-rail:
    backgroundColor: "{colors.chrome-dark}"
    textColor: "{colors.ink-secondary-dark}"
    typography: "{typography.chrome-row}"
    padding: 12px 10px
    width: 248px
  thread-row:
    backgroundColor: transparent
    textColor: "{colors.ink-secondary-dark}"
    typography: "{typography.chrome-row}"
    rounded: "{rounded.sm}"
    padding: 7px 10px
    height: 36px
  thread-row-selected:
    backgroundColor: "{colors.surface-selected-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.chrome-row}"
    rounded: "{rounded.sm}"
    padding: 7px 10px
    height: 36px
  composer-dock:
    backgroundColor: "{colors.surface-raised-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.body-conversation}"
    rounded: "{rounded.lg}"
    padding: 12px 14px 10px
  skill-chip:
    backgroundColor: "{colors.accent-violet-soft-dark}"
    textColor: "{colors.accent-violet-dark}"
    typography: "{typography.code-inline}"
    rounded: "{rounded.pill}"
    padding: 0 8px
    height: 22px
  slash-chip:
    backgroundColor: "{colors.accent-soft-dark}"
    textColor: "{colors.accent-dark}"
    typography: "{typography.code-inline}"
    rounded: "{rounded.pill}"
    padding: 0 8px
    height: 22px
  sandbox-segmented:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.ink-secondary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 2px
    height: 30px
  pill-tab:
    backgroundColor: transparent
    textColor: "{colors.ink-muted-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 10px
    height: 28px
  pill-tab-active:
    backgroundColor: "{colors.surface-raised-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 0 10px
    height: 28px
  button-primary:
    backgroundColor: "{colors.primary-dark}"
    textColor: "{colors.on-primary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 32px
  button-cobalt:
    backgroundColor: "{colors.cta-cobalt-dark}"
    textColor: "{colors.on-cobalt}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 30px
  button-secondary:
    backgroundColor: "{colors.surface-raised-dark}"
    textColor: "{colors.ink-secondary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 32px
  button-outline:
    backgroundColor: transparent
    textColor: "{colors.ink-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 32px
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.ink-secondary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: 0 10px
    height: 28px
  button-destructive:
    backgroundColor: "{colors.status-danger-dark}"
    textColor: "{colors.on-cobalt}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: 0 12px
    height: 32px
  text-input:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.body-ui}"
    rounded: "{rounded.sm}"
    padding: 0 10px
    height: 32px
  text-input-focused:
    backgroundColor: "{colors.surface-raised-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.body-ui}"
    rounded: "{rounded.sm}"
  diff-file-card:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.code-diff}"
    rounded: "{rounded.md}"
    padding: 0
  diff-line-add:
    backgroundColor: "{colors.diff-add-bg-dark}"
    textColor: "{colors.syn-fg-dark}"
    typography: "{typography.code-diff}"
    height: 21px
  diff-line-del:
    backgroundColor: "{colors.diff-del-bg-dark}"
    textColor: "{colors.syn-fg-dark}"
    typography: "{typography.code-diff}"
    height: 21px
  badge-status-running:
    backgroundColor: "{colors.status-running-soft-dark}"
    textColor: "{colors.status-running-dark}"
    typography: "{typography.meta-tabular}"
    rounded: "{rounded.xs}"
    padding: 0 6px
    height: 20px
  badge-status-done:
    backgroundColor: "{colors.status-success-soft-dark}"
    textColor: "{colors.status-success-dark}"
    typography: "{typography.meta-tabular}"
    rounded: "{rounded.xs}"
    padding: 0 6px
    height: 20px
  badge-status-attention:
    backgroundColor: "{colors.status-warning-soft-dark}"
    textColor: "{colors.status-warning-dark}"
    typography: "{typography.meta-tabular}"
    rounded: "{rounded.xs}"
    padding: 0 6px
    height: 20px
  badge-status-error:
    backgroundColor: "{colors.status-danger-soft-dark}"
    textColor: "{colors.status-danger-dark}"
    typography: "{typography.meta-tabular}"
    rounded: "{rounded.xs}"
    padding: 0 6px
    height: 20px
  kbd-cap:
    backgroundColor: "{colors.surface-hover-dark}"
    textColor: "{colors.ink-muted-dark}"
    typography: "{typography.meta-tabular}"
    rounded: "{rounded.xs}"
    padding: 0 5px
    height: 20px
  command-palette:
    backgroundColor: "{colors.surface-raised-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.body-ui}"
    rounded: "{rounded.md}"
    padding: 8px
---

## Overview

OpenAI Codex Desktop is designed as a native **command center for parallel coding agents**, bridging the calm clarity of OpenAI's consumer interfaces with the structural density of a desktop IDE. Unlike ChatGPT's stark monochrome chat shell or pure-black (`#000000`) terminal apps, Codex anchors on five cool smoked-graphite dark surfaces (`{colors.canvas-dark}` through `{colors.surface-selected-dark}`) and native macOS alabaster-mist light surfaces (`{colors.canvas-light}` through `{colors.surface-selected-light}`).

Because developers often keep ChatGPT, an IDE, and Codex open side-by-side, the system introduces a disciplined **Codex Cobalt** (`{colors.accent-dark}` / `{colors.accent-light}`) paired with a secondary **Codex Violet** (`{colors.accent-violet-dark}` / `{colors.accent-violet-light}`) solely for window identity, active agent indicators, focus rings, execution actions, and `$skill` chips. Every surrounding surface stays cool neutral graphite so code diffs, syntax highlighting, and conversation prose carry the visual weight without chromatic fatigue.

The workspace is structured as three coordinated planes beneath a unified 48px titlebar (`{spacing.topbar-height}`): a 248px repository-grouped sidebar for orchestrating parallel threads, a centered 720px conversation column anchored by an elevated 18px floating composer dock (`{rounded.lg}`), and a 360px right-hand diff & terminal inspector navigated through full-pill tabs (`{rounded.pill}`).

**Key Characteristics:**

- Five stepped smoked-graphite dark surfaces (`{colors.canvas-dark}` `#0d0f13` to `{colors.surface-selected-dark}` `#2a3142`) and cool alabaster-mist light surfaces (`{colors.canvas-light}` `#ffffff` to `{colors.surface-selected-light}` `#e4e8f2`) — never harsh `#000000` void.
- Restrained Codex Cobalt (`{colors.accent-dark}`) + Violet (`{colors.accent-violet-dark}`) branding differentiates the agent workbench from ChatGPT's pure black-and-white shell without flooding chrome.
- Native desktop typography pairing OpenAI Sans / SF Pro Text for conversation and controls (13px chrome, 14px reading prose) with SF Mono / JetBrains Mono and `tabular-nums` across every diff, line number, path, and metric.
- Tiered 5-step corner radius vocabulary (`4px` keycaps/badges, `8px` controls/rows, `12px` cards/diffs, `18px` floating composer dock, `9999px` inspector tabs & skill chips) — never one uniform radius everywhere.
- Hairline-first depth (`1px` translucent borders + `1px` top-edge specular inset highlight), reserving multi-layer drop shadows strictly for the floating `{components.composer-dock}` and modal overlays.
- First-class Git diff and multi-agent status semantics (`running`, `done`, `attention`, `error`, plus translucent emerald/crimson diff washes and gutter tints).

## Colors

### Surface Elevation (Dark Mode — Default)

- **Canvas** (`{colors.canvas-dark}` — `#0d0f13`): Primary conversation stage and terminal background. Cool near-black with slight slate bias to reduce halation against bright text.
- **Chrome** (`{colors.chrome-dark}` — `#12151b`): Persistent left thread sidebar and unified window chrome. Translucent variant (`{colors.chrome-glass-dark}` — `rgba(18, 21, 27, 0.84)`) backs the sticky 48px titlebar with `backdrop-filter: blur(16px) saturate(1.15)`.
- **Surface** (`{colors.surface-dark}` — `#171b23`): Diff file containers, recessed code blocks, inspector body, and settings panels.
- **Surface Raised** (`{colors.surface-raised-dark}` — `#1d222d`): Floating composer dock, active inspector pill tabs, secondary buttons, popovers, and command palette.
- **Surface Hover** (`{colors.surface-hover-dark}` — `#242a38`): Interactive row hover and keyboard cap fill.
- **Surface Selected** (`{colors.surface-selected-dark}` — `#2a3142`): Currently selected thread row in the sidebar and active navigation target.

### Surface Elevation (Light Mode — macOS Native)

- **Canvas** (`{colors.canvas-light}` — `#ffffff`): Clean paper reading floor for conversation prose and inline code diffs.
- **Chrome** (`{colors.chrome-light}` — `#f3f5f8`): Native macOS sidebar mist and translucent topbar (`{colors.chrome-glass-light}`).
- **Surface** (`{colors.surface-light}` — `#f7f8fb`): Subtle recessed surface for diff cards, inspector pane, and segmented switch tracks.
- **Surface Raised** (`{colors.surface-raised-light}` — `#ffffff`): Pure white lifted composer dock, active pill tabs, and floating menus with subtle hairline and specular edge.
- **Surface Hover** (`{colors.surface-hover-light}` — `#eceff5`) and **Surface Selected** (`{colors.surface-selected-light}` — `#e4e8f2`): Cool slate-tinted selection states matching macOS sidebar vibrancy.

### Brand & Action Identity

- **Codex Cobalt** (`{colors.accent-dark}` — `#5470ff` / `{colors.accent-light}` — `#3952e6`): Primary brand anchor, keyboard focus ring, active running-agent indicator, `/command` chips, and brand emblem base.
- **Cobalt Execution CTA** (`{colors.cta-cobalt-dark}` — `#4b67fa` / `{colors.cta-cobalt-light}` — `#3952e6`, text `{colors.on-cobalt}` `#ffffff`): Reserved for high-intent agent execution triggers (Run / Send turn inside the composer).
- **Codex Violet** (`{colors.accent-violet-dark}` — `#8b75ff` / `{colors.accent-violet-light}` — `#6950e8`): Strictly scoped to `$skill` tokens (`$review`, `$split-pr`) and the secondary stop of the app icon gradient. Never used for general borders or primary buttons.
- **Primary Monochrome** (`{colors.primary-dark}` — `#f2f4f8` on dark with `{colors.on-primary-dark}` `#0d0f13`; `{colors.primary-light}` — `#12151b` on light with `{colors.on-primary-light}` `#ffffff`): Default calm high-contrast CTA (Commit changes, Confirm, Save) preserving OpenAI's restrained desktop voice.

### Text Hierarchy

- **Primary Ink** (`{colors.ink-dark}` — `#f2f4f8` / `{colors.ink-light}` — `#101319`): Headlines, primary conversation text, active row labels, and active buttons (exceeds 15:1 contrast on canvas).
- **Secondary Ink** (`{colors.ink-secondary-dark}` — `#b4bccb` / `{colors.ink-secondary-light}` — `#475063`): Supporting panel copy, inactive thread titles, and secondary button text (exceeds 8:1 contrast).
- **Muted Ink** (`{colors.ink-muted-dark}` — `#7c8598` / `{colors.ink-muted-light}` — `#6e778a`): Timestamps, repository branch paths, placeholders, and shortcut hints (clears WCAG AA 4.5:1).
- **Faint Ink** (`{colors.ink-faint-dark}` — `#565f72` / `{colors.ink-faint-light}` — `#9aa3b5`): Diff line numbers, idle status dots, and disabled states.

### Hairlines & Specular Borders

- **Hairline** (`{colors.hairline-dark}` — `rgba(255, 255, 255, 0.08)` / `{colors.hairline-light}` — `rgba(15, 23, 42, 0.09)`): Default 1px pane dividers, card outlines, and section rules.
- **Hairline Strong** (`{colors.hairline-strong-dark}` — `rgba(255, 255, 255, 0.15)` / `{colors.hairline-strong-light}` — `rgba(15, 23, 42, 0.16)`): Interactive control outlines, inputs, active pill tabs, and composer dock ring.
- **Specular Highlight** (`{colors.specular-dark}` / `{colors.specular-light}`): Applied as `inset 0 1px 0` on raised controls, composer dock, and active pills to echo native macOS materials.

### Agent Lifecycle & Git Diff Semantics

- **Running** (`{colors.status-running-dark}` `#5b7cff` / `{colors.status-running-light}` `#3952e6`, soft fill `15%` / `10%`): Active background agent turns and running status dots.
- **Success / Addition** (`{colors.status-success-dark}` `#34c77b` / `{colors.status-success-light}` `#168a4e`): Completed threads, passing tests, diff line wash (`{colors.diff-add-bg-dark}` / `{colors.diff-add-bg-light}`), and sign gutter (`{colors.diff-add-gutter-dark}` / `{colors.diff-add-gutter-light}`).
- **Attention / Approval** (`{colors.status-warning-dark}` `#f0a93b` / `{colors.status-warning-light}` `#b8730b`): Threads waiting for human permission approval or full-access sandbox warnings.
- **Danger / Deletion** (`{colors.status-danger-dark}` `#f25c66` / `{colors.status-danger-light}` `#d13440`): Failed commands, destructive confirmations, diff deletion wash (`{colors.diff-del-bg-dark}` / `{colors.diff-del-bg-light}`), and sign gutter.

### Syntax Highlighting

| Token                     | Dark Hex  | Light Hex | Role                                      |
| ------------------------- | --------- | --------- | ----------------------------------------- |
| `{colors.syn-fg-*}`       | `#e7ebf3` | `#1b202b` | Default identifiers and punctuation       |
| `{colors.syn-keyword-*}`  | `#b79cff` | `#6440b8` | Keywords, storage modifiers, control flow |
| `{colors.syn-function-*}` | `#8ab4ff` | `#2952a3` | Function names, method calls              |
| `{colors.syn-string-*}`   | `#7ed9a4` | `#1b7a47` | String literals, template parts           |
| `{colors.syn-type-*}`     | `#e8c589` | `#916216` | Types, interfaces, class names            |
| `{colors.syn-number-*}`   | `#f2a3c7` | `#a83b73` | Numeric literals, constants, booleans     |
| `{colors.syn-comment-*}`  | `#6d7689` | `#7d8699` | Comments, docstrings                      |
| `{colors.syn-operator-*}` | `#9ea8bc` | `#525b6e` | Operators, delimiters                     |

## Typography

### Font Family

- **UI & Conversation Sans:** **OpenAI Sans** primary, falling back seamlessly to native desktop stacks: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter Variable", system-ui, sans-serif` (and `"PingFang SC", "Microsoft YaHei UI"` for CJK). OpenType features `calt` and `liga` stay enabled across UI roles.
- **Code, Diffs & System Identifiers:** `ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace` with `font-variant-numeric: tabular-nums` (`tnum`) enabled on every line number, diff stat (`+142 -28`), duration, and token counter.

### Hierarchy

| Token                            | Size   | Weight | Line Height | Letter Spacing | Use                                                            |
| -------------------------------- | ------ | ------ | ----------- | -------------- | -------------------------------------------------------------- |
| `{typography.display}`           | 28px   | 600    | 1.20        | -0.7px         | Workspace empty states, welcome screens, spec titles           |
| `{typography.heading-l}`         | 20px   | 600    | 1.30        | -0.4px         | Settings section headings, modal headers                       |
| `{typography.heading-m}`         | 16px   | 600    | 1.35        | -0.2px         | Thread titles in conversation header, panel section titles     |
| `{typography.heading-s}`         | 14px   | 600    | 1.40        | -0.1px         | Card titles, dialog headers, project group headers             |
| `{typography.body-conversation}` | 14px   | 400    | 1.60        | -0.08px        | User prompts, assistant prose, composer editor text (max 65ch) |
| `{typography.body-ui}`           | 13px   | 400    | 1.45        | 0              | Settings descriptions, secondary panel copy, inputs            |
| `{typography.chrome-row}`        | 13px   | 500    | 1.35        | 0              | Sidebar thread rows, titlebar breadcrumbs, menu items          |
| `{typography.label}`             | 12.5px | 500    | 1.0         | 0              | Buttons, pill tabs, segmented controls                         |
| `{typography.meta-tabular}`      | 11.5px | 500    | 1.30        | 0              | Timestamps, diff counters, status badges, keycaps (`tnum`)     |
| `{typography.code-diff}`         | 12.5px | 400    | 1.65        | 0              | Diff hunks, fenced code blocks, terminal output                |
| `{typography.code-inline}`       | 12px   | 500    | 1.40        | 0              | `$skill` chips, `/command` chips, inline code, file paths      |

### Principles

- **Native desktop density, never web-marketing bloat.** Chrome rows sit at `13px` and labels at `12.5px` so parallel threads, file trees, and diff headers stay scannable without scrolling endlessly.
- **Clear separation between prose and execution.** Conversation text breathes at `14px / 1.60` capped at `720px` (`~65ch`), while code blocks, paths, and diff hunks drop cleanly into `12.5px` tabular monospace.
- **No all-caps tracked eyebrows.** Headings and group labels stay sentence case; hierarchy relies on weight (`500` vs `600`), size, and ink opacity rather than shouty uppercase labels.
- **Tabular numerals everywhere numbers change.** Every diff delta (`+14 -4`), elapsed timer, line number, and context percentage uses `tnum` so columns never jitter during streaming turns.

### Note on Font Substitutes

OpenAI Sans is proprietary. On macOS, **SF Pro Text / SF Pro Display** and **SF Mono** are the natural native replacements; cross-platform web and Windows builds substitute **Inter Variable** (with `cv01`, `calt`) and **JetBrains Mono**.

## Layout

### Spacing System

- **Base unit:** `4px` (`{spacing.xxs}`).
- **Scale:** `{spacing.xxs}` 4 · `{spacing.xs}` 6 · `{spacing.sm}` 8 · `{spacing.md}` 12 · `{spacing.lg}` 16 · `{spacing.xl}` 20 · `{spacing.xxl}` 24 · `{spacing.section-sm}` 32 · `{spacing.section}` 48.
- **Control & row rhythm:** `6–8px` gap between inline toolbar buttons; `2–4px` vertical gap between stacked sidebar thread rows; `12–16px` padding inside cards and inspector panes.

### Desktop Pane Geometry

- **Unified Titlebar:** `{spacing.topbar-height}` (`48px`) sticky across the window top, housing macOS traffic-light clearance on the left, active repository/branch breadcrumb in the center-left, and panel layout toggles + sandbox status on the right.
- **Left Sidebar (Agent Orchestration):** `{spacing.sidebar-width}` (`248px`, resizable `220–320px`), grouping parallel threads under project/repository headers with pinned tasks at top and live status dots per thread.
- **Center Conversation Stage:** Flexible fluid pane with inner content centered at `{spacing.conversation-max}` (`720px`) and `20px` horizontal gutters, anchored at the bottom by the floating `{components.composer-dock}`.
- **Right Inspector Drawer (Diff & Terminal):** `{spacing.inspector-width}` (`360px`, resizable up to `50%` of viewport for wide diffs), separated by a 1px `{colors.hairline-*}` edge and switched via pill tabs (`Diff`, `Terminal`, `Context`).

### Whitespace Philosophy

Information density is purposeful: dense inside navigation rails and diff lists (36px thread rows, 21px diff lines) so developers monitor 6–10 concurrent tasks at a glance, balanced by generous horizontal margins around the 720px conversation column so reading long agent explanations stays effortless.

## Elevation & Depth

Codex relies primarily on **stepped surface luminance + 1px hairlines + subtle top-edge specular highlights** rather than heavy drop shadows. True drop shadows are restricted to surfaces that physically float over scrolling content.

| Level               | Surface                                                          | Border / Highlight                                          | Shadow                                                                                                                                                   | Use                                                         |
| ------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 0 — Recessed Stage  | `{colors.canvas-dark}` / `{colors.canvas-light}`                 | None                                                        | None                                                                                                                                                     | Conversation floor, terminal viewport                       |
| 1 — Window Chrome   | `{colors.chrome-dark}` / `{colors.chrome-light}`                 | 1px `{colors.hairline-*}` seam                              | None                                                                                                                                                     | Left thread sidebar, unified 48px titlebar                  |
| 2 — Contained Panel | `{colors.surface-dark}` / `{colors.surface-light}`               | 1px `{colors.hairline-*}`                                   | None                                                                                                                                                     | Diff file cards, code blocks, settings sections             |
| 3 — Raised Control  | `{colors.surface-raised-dark}` / `{colors.surface-raised-light}` | 1px `{colors.hairline-strong-*}` + `inset 0 1px 0` specular | `0 1px 2px rgba(0,0,0,0.32)` (dark) / `0 1px 2px rgba(15,23,42,0.06)` (light)                                                                            | Active pill tabs, segmented active state, secondary buttons |
| 4 — Floating Dock   | `{colors.surface-raised-dark}` / `{colors.surface-raised-light}` | 1px `{colors.hairline-strong-*}` + specular                 | `0 2px 6px rgba(0,0,0,0.36), 0 18px 42px -16px rgba(0,0,0,0.72)` (dark) / `0 2px 6px rgba(15,23,42,0.05), 0 14px 32px -12px rgba(15,23,42,0.14)` (light) | `{components.composer-dock}`, command palette, popovers     |

### Material Depth

- **Translucent Titlebar:** `{colors.chrome-glass-dark}` / `{colors.chrome-glass-light}` with `backdrop-filter: blur(16px) saturate(1.15)` allows scrolling thread content to pass subtly behind the 48px chrome bar without visual clutter.
- **No continuously repainting animations:** Status dots use static soft halos (`0 0 0 3px {colors.status-running-soft-dark}`) or discrete low-frequency stepped transitions — never continuous 60/120Hz glow loops that spike GPU usage on desktop displays.

## Shapes

### Border Radius Scale

| Token            | Value  | Use                                                                                                                       |
| ---------------- | ------ | ------------------------------------------------------------------------------------------------------------------------- |
| `{rounded.none}` | 0px    | Full-bleed pane splits, window seams                                                                                      |
| `{rounded.xs}`   | 4px    | Keyboard shortcut caps (`{components.kbd-cap}`), compact status badges                                                    |
| `{rounded.sm}`   | 8px    | Standard buttons, inputs, sidebar thread rows, dropdown items                                                             |
| `{rounded.md}`   | 12px   | Diff file cards, code blocks, settings panels, command palette, dialogs                                                   |
| `{rounded.lg}`   | 18px   | Floating `{components.composer-dock}` (scales to `{rounded.xl}` 20px on tall multi-line states)                           |
| `{rounded.pill}` | 9999px | Inspector tabs (`{components.pill-tab}`), `$skill` and `/command` chips, sandbox segmented switch, circular icon triggers |

### Geometry Pairing Rule

Controls inside chrome stay **8px rounded rectangles** (`{rounded.sm}`) for compact developer alignment, while view switchers, skill tokens, and execution mode toggles shift to **full pills** (`{rounded.pill}`) so semantic context tags read distinctly from structural buttons.

## Components

### Window Chrome & Multi-Agent Sidebar

**`window-titlebar`** — Unified 48px top chrome bar.

- Background `{colors.chrome-glass-dark}` (light `{colors.chrome-glass-light}`), height `48px`, bottom border 1px `{colors.hairline-*}`. Left holds window controls and repo/branch breadcrumb (`{typography.chrome-row}`); right holds sandbox indicator chip, inspector toggles, and `⌘K` shortcut hint.

**`sidebar-rail`** — Parallel agent thread hub.

- Background `{colors.chrome-dark}` (light `{colors.chrome-light}`), width `248px`, right border 1px `{colors.hairline-*}`, inner padding `12px 10px`. Groups threads under repository headers with thread counts in `{typography.meta-tabular}`.

**`thread-row`** + **`thread-row-selected`** — Individual parallel agent thread entry.

- Height `36px` (or two-line `46px` with diff metadata), rounded `{rounded.sm}` (8px), padding `7px 10px`, leading `7px` circular status dot (`running` Cobalt with 3px soft halo, `attention` Amber with 3px halo, `done` Emerald, `idle` Faint), truncated title in `{typography.chrome-row}`, optional diff delta (`+142 -28`) in `{typography.meta-tabular}`. Selected state fills `{colors.surface-selected-*}` with `{colors.ink-*}`.

### Composer & Skill Orchestration

**`composer-dock`** — Elevated prompt & agent dispatch dock.

- Background `{colors.surface-raised-*}`, 1px border `{colors.hairline-strong-*}`, rounded `{rounded.lg}` (`18px`), Level 4 floating shadow + specular top highlight, padding `12px 14px 10px`. Top zone holds inline `$skill` / `/command` chips and prompt input (`{typography.body-conversation}`); lower toolbar separated by a subtle 1px hairline holds `{components.sandbox-segmented}`, model/effort picker, attachment trigger, and `{components.button-cobalt}` send trigger.

**`skill-chip`** (`$review`, `$split-pr`) & **`slash-chip`** (`/test`, `/compact`)

- Height `22px`, rounded `{rounded.pill}`, padding `0 8px`, type `{typography.code-inline}` (`12px` mono). `$skill` uses `{colors.accent-violet-soft-*}` with `{colors.accent-violet-*}` text and translucent violet hairline; `/command` uses `{colors.accent-soft-*}` with `{colors.accent-*}` text.

**`sandbox-segmented`** — Execution boundary switcher (`Read-only` / `Sandbox` / `Full access`).

- Track fills `{colors.surface-*}`, 1px `{colors.hairline-*}` border, height `30px`, padding `2px`, rounded `{rounded.pill}`. Active segment lifts to `{colors.surface-raised-*}` with `{colors.ink-*}` and Level 3 shadow. Selecting `Full access` surfaces an amber shield icon (`{colors.status-warning-*}`).

### Buttons & Controls

**`button-primary`** — Calm high-contrast confirmation CTA ("Commit changes", "Save").

- Background `{colors.primary-*}`, text `{colors.on-primary-*}`, type `{typography.label}`, height `32px` (compact `28px`, micro `24px`), padding `0 12px`, rounded `{rounded.sm}` (`8px`).

**`button-cobalt`** — Branded execution trigger ("Run", "Send turn").

- Background `{colors.cta-cobalt-*}`, text `{colors.on-cobalt}`, type `{typography.label}`, height `30px`, padding `0 12px`, rounded `{rounded.sm}`, 1px translucent white inner top edge (`rgba(255,255,255,0.2)`).

**`button-secondary`** — Raised neutral utility action.

- Background `{colors.surface-raised-*}`, text `{colors.ink-secondary-*}`, 1px `{colors.hairline-*}`, height `32px`, rounded `{rounded.sm}`.

**`button-outline`** — Hairline bordered action ("Undo", "Cancel", secondary toolbar actions).

- Background transparent, 1px border `{colors.hairline-strong-*}`, text `{colors.ink-*}`, height `32px` (micro `24px` in diff footers), rounded `{rounded.sm}`.

**`button-ghost`** — Borderless icon or text toolbar trigger.

- Background transparent, text `{colors.ink-secondary-*}`, fills `{colors.surface-hover-*}` on active/press, rounded `{rounded.sm}`.

**`button-destructive`** — Irreversible action ("Delete worktree", "Discard all").

- Background `{colors.status-danger-*}`, text `{colors.on-cobalt}`, height `32px`, rounded `{rounded.sm}`.

### Inputs, Badges & Keyboard Hints

**`text-input`** + **`text-input-focused`**

- Background `{colors.surface-*}`, 1px border `{colors.hairline-strong-*}`, text `{colors.ink-*}`, placeholder `{colors.ink-muted-*}`, type `{typography.body-ui}`, height `32px`, padding `0 10px`, rounded `{rounded.sm}`. Focused state raises surface to `{colors.surface-raised-*}` and applies a `2px` `{colors.accent-*}` focus ring.

**`badge-status-*`** — Compact lifecycle pills (`Running`, `Done`, `Needs approval`, `Blocked`).

- Height `20px`, padding `0 6px`, rounded `{rounded.xs}` (`4px`), type `{typography.meta-tabular}` (`11.5px`), tinted soft background (`10–15%` alpha) paired with matching semantic foreground ink.

**`kbd-cap`** — Native macOS shortcut keycap (`⌘`, `⇧`, `K`, `↵`).

- Height `20px`, min-width `20px`, padding `0 5px`, rounded `{rounded.xs}` (`4px`), background `{colors.surface-hover-*}`, text `{colors.ink-muted-*}`, type `{typography.meta-tabular}`.

### Right Inspector & Code Diff Review

**`pill-tab`** + **`pill-tab-active`** — Inspector mode switch (`Diff`, `Terminal`, `Context`).

- Height `28px`, padding `0 10px`, rounded `{rounded.pill}`, type `{typography.label}`. Active tab lifts to `{colors.surface-raised-*}` with 1px `{colors.hairline-strong-*}` and Level 3 shadow; inactive tabs remain transparent `{colors.ink-muted-*}`.

**`diff-file-card`** — File-level code change review unit.

- Background `{colors.surface-*}`, 1px border `{colors.hairline-*}`, rounded `{rounded.md}` (`12px`), zero outer padding. Header row (`36px`) displays monospace file path (`{typography.code-inline}`), tabular `+/-` counts, and collapse toggle. Footer bar (`44px`, top hairline border) anchors left-aligned `Undo` (`{components.button-outline}`) and right-aligned `Commit changes` (`{components.button-primary}`).

**`diff-line-add`** & **`diff-line-del`** — Individual hunk rows inside `{components.diff-file-card}`.

- 3-column grid: `36px` right-aligned line number (`{colors.ink-faint-*}`), `20px` centered `+`/`-` sign gutter (`{colors.diff-add-gutter-*}` / `{colors.diff-del-gutter-*}`), and fluid syntax-highlighted code (`{typography.code-diff}`, `21px` row height) over subtle translucent wash (`{colors.diff-add-bg-*}` / `{colors.diff-del-bg-*}`).

**`command-palette`** — Quick switcher (`⌘K`) and `$skill` menu overlay.

- Background `{colors.surface-raised-*}`, 1px `{colors.hairline-strong-*}`, rounded `{rounded.md}` (`12px`), Level 4 shadow, `8px` outer padding, `36px` selectable rows highlighting with `{colors.surface-selected-*}`.

## Do's and Don'ts

### Do

- Build dark interfaces on the 5-step smoked-graphite ladder (`#0d0f13` → `#2a3142`) so pane boundaries read clearly without heavy borders.
- Keep Codex Cobalt (`{colors.accent-*}`) and Violet (`{colors.accent-violet-*}`) tightly scoped to window identity, active running state, focus rings, execution actions, and `$skill` / `/command` chips.
- Maintain full Light and Dark token parity across chrome, diff washes, and syntax highlighting — never ship dark-only hardcoded colors.
- Pair `8px` (`{rounded.sm}`) structural controls with `9999px` (`{rounded.pill}`) semantic tabs/chips and an `18px` (`{rounded.lg}`) floating composer dock.
- Apply `tabular-nums` (`tnum`) to every diff stat, line number, timer, and context meter.
- Keep conversation prose capped at `720px` (`~65ch`) even on ultrawide monitors.

### Don't

- Don't use pure `#000000` black as the default dark workspace floor; it creates harsh contrast halation during long code reviews.
- Don't flood sidebars, cards, or secondary buttons with blue/purple gradients or neon glows — Codex's brand accent is crisp and surgical.
- Don't reuse uniform border radii across cards, inputs, composer, and tabs; collapsing the 5-tier scale erases desktop hierarchy.
- Don't add drop shadows to inline cards, sidebar rows, or flat panels; reserve shadows strictly for floating docks and overlays.
- Don't animate idle status indicators or backgrounds at 60/120Hz; avoid continuous repaints on desktop displays.
- Don't mix diff addition/deletion greens and reds with general decorative UI elements — keep emerald and crimson unambiguously tied to code changes and execution outcomes.

## Responsive Behavior

### Breakpoints

| Name            | Width       | Key Changes                                                                                                      |
| --------------- | ----------- | ---------------------------------------------------------------------------------------------------------------- |
| Ultrawide       | ≥ 1536px    | Three panes visible; conversation column stays centered at `720px`, inspector expands up to `440px`              |
| Desktop         | 1200–1535px | Default 3-pane command center (`248px` sidebar + fluid stage + `360px` diff inspector)                           |
| Compact Desktop | 960–1199px  | Right diff inspector collapses into an overlay drawer or toggleable split; sidebar narrows to `224px`            |
| Tablet          | 640–959px   | Left thread sidebar collapses into a slide-over sheet; single active pane (`Conversation` or `Diff`) fills width |
| Mobile          | < 640px     | Single-column stack; composer dock pins to bottom safe-area with `16px` radius and 44px touch targets            |

### Touch & Pointer Targets

- Desktop pointer controls use `28–32px` heights (`24px` for dense inline diff footer micro actions) with `8px` radius.
- On coarse-pointer / touch devices, interactive hit areas expand to at least `44×44px` via invisible hit-area padding without bloating visual chrome density.

### Collapsing Strategy

- **Right Diff Inspector** collapses first below `1200px`, remaining one shortcut (`⌘⇧D`) or titlebar toggle away.
- **Left Thread Sidebar** collapses below `960px` into a frosted overlay sheet (`{colors.chrome-glass-*}`).
- **Composer Toolbar** wraps secondary pickers (model/effort) cleanly above or behind a compact trigger on narrow widths while keeping the sandbox indicator and Cobalt run button pinned on the primary action row.

## Iteration Guide

1. Reference every color, type role, radius, and spacing dimension via `{token.refs}` — never hardcode raw hex values inside components.
2. Start every new desktop container on `{colors.surface-*}` with a 1px `{colors.hairline-*}` border; promote to `{colors.surface-raised-*}` only when interactive or floating above scrolling content.
3. Keep primary confirmations in monochrome `{components.button-primary}` and reserve `{components.button-cobalt}` exclusively for agent execution / turn dispatch so two competing accents never fight in one pane.
4. Keep `$skill` chips Violet (`{components.skill-chip}`) and `/command` chips Cobalt (`{components.slash-chip}`) so prompt syntax remains instantly scannable.
5. Whenever adding a new component state (`-focused`, `-disabled`, `-selected`), declare it as its own entry in frontmatter `components:` rather than burying values in prose.
6. Verify every new component in both Dark (`canvas-dark`) and Light (`canvas-light`) modes — especially hairline contrast, diff gutter tints, and active pill elevation.

## Known Gaps

- **OpenAI Sans licensing:** OpenAI Sans is proprietary; public implementations fall back to SF Pro on macOS and Inter Variable cross-platform, which may require `+1–2%` line-height tuning on tight labels.
- **Native window vibrancy:** Exact macOS `NSVisualEffectView` wallpaper bleed-through behind the sidebar cannot be reproduced identically in standard browsers; `{colors.chrome-glass-*}` with `blur(16px) saturate(1.15)` serves as the web/Electron approximation.
- **Integrated terminal ANSI 16-color palette:** Terminal foreground/background/selection align with `{colors.canvas-*}` and `{colors.ink-*}`, while full 16-color ANSI escapes are left to the host terminal theme configuration.
- **Motion curves & durations:** Interactive easing curves (drawer slide, palette entrance, composer expand) are intentionally brief (`120–180ms` ease-out) and respect `prefers-reduced-motion`; fine-grained spring choreography is outside this token baseline.
