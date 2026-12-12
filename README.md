<div align="center">
  <br>
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/icon.svg" width="76" height="76" alt="公众号成稿台图标">
  <h1>公众号成稿台</h1>
  <p><sub>WECHAT STUDIO · LOCAL-FIRST EDITORIAL WORKBENCH</sub></p>
  <p><strong>从一条零散灵感或一份 Markdown 出发，把写作、质检、暗房生图、排版直推、小红书一稿多发与复盘留在同一张桌面。</strong></p>
  <br>
  <p>
    <a href="#方式一deepseek-harness-插件"><img alt="DeepSeek Harness 0.2.x" src="https://img.shields.io/badge/DeepSeek%20Harness-0.2.x-2D2C2A?style=flat-square&labelColor=171716"></a>
    <a href="#方式二antigravity-原生-mcp-app"><img alt="Antigravity MCP App" src="https://img.shields.io/badge/Antigravity-MCP%20App-2D2C2A?style=flat-square&labelColor=171716"></a>
    <a href="#方式三独立-cli-与外部-agent"><img alt="CLI wechat-studio" src="https://img.shields.io/badge/CLI-wechat--studio-2D2C2A?style=flat-square&labelColor=171716"></a>
    <a href="#配置与架构"><img alt="Zero Runtime Deps" src="https://img.shields.io/badge/Runtime-Zero%20Deps-2D2C2A?style=flat-square&labelColor=171716"></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/License-MIT-FF5A2C?style=flat-square&labelColor=171716"></a>
  </p>
  <p>
    <a href="#快速开始">快速开始</a> &nbsp;·&nbsp;
    <a href="#全景链路">全景链路</a> &nbsp;·&nbsp;
    <a href="#六大工坊">六大工坊</a> &nbsp;·&nbsp;
    <a href="#外部-agent-与-cli">外部 Agent 与 CLI</a> &nbsp;·&nbsp;
    <a href="#配置与架构">配置与架构</a> &nbsp;·&nbsp;
    <a href="#作者与交流">作者与交流</a> &nbsp;·&nbsp;
    <a href="SPONSOR.md">赞赏支持</a>
  </p>
</div>

<br>

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/hero.webp" alt="公众号成稿台：从备稿灵感、按段改稿、暗房生图到公众号排版、一稿多发与数据复盘" width="100%">

<p align="center">
  <sub>本地优先 · 零运行时依赖 · 数据存于 <code>~/.dsh/wechat-studio/</code>，在 DSH、Antigravity 与 CLI 间实时互通。</sub>
</p>

<br>

---

## 快速开始

一套本地数据目录 `~/.dsh/wechat-studio/`（内置跨进程文件锁），**三种运行入口**按需选择、随时无缝切换：

| 入口方式 | 适合场景 | 文本模型方案 | 安装命令 |
| --- | --- | --- | --- |
| **DeepSeek Harness 插件** | DSH 桌面版 / 网页版用户 | 复用 DSH 宿主模型（支持按场景分槽位） | `dsh plugin --profile desktop add dsh-wechat-studio` |
| **Antigravity 原生 MCP App** | Antigravity 侧边栏 / 全屏画布 | **免额外文本 Key**，直用订阅模型；亦可直连自有 API | `agy plugin install https://github.com/lqshow/dsh-wechat-studio` |
| **独立 CLI（`wechat-studio`）** | Claude Code / Cursor / Codex / 自动化脚本 | 零依赖直跑排版、体检、推草稿与小红书导出 | `npm install -g dsh-wechat-studio` |
| **Obsidian 插件（v1 排版复制）** | 在 Obsidian 里写稿的作者 | 不需要文本模型：当前笔记直接排版、复制或推草稿 | 见 [obsidian/README.md](obsidian/README.md) |

### 方式一：DeepSeek Harness 插件

在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的「插件 → 添加插件」中输入 **`dsh-wechat-studio`** 一键安装；或使用命令行（需要 DSH `>=0.2.1-rc.5 <0.4.0`，纯 JS 引擎，macOS / Windows / Linux 通用）：

<table>
<tr>
<td width="50%" valign="top">

**桌面版**

```bash
dsh plugin --profile desktop add dsh-wechat-studio
```

<sub>安装前请完全退出 DeepSeek Harness，完成后重新打开。</sub>

</td>
<td width="50%" valign="top">

**网页版**

```bash
dsh plugin --profile web add dsh-wechat-studio
```

<sub>安装完成后重启 <code>dsh web</code> 即可在侧栏进入。</sub>

</td>
</tr>
</table>

<details>
<summary>查看插件窗口安装示意图</summary>
<br>
<p align="center">
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/install.webp" alt="在 DeepSeek Harness 的添加插件窗口中输入 dsh-wechat-studio" width="680">
</p>
</details>

### 方式二：Antigravity 原生 MCP App

内置 `.antigravity-plugin/plugin.json` 与零外部依赖的 MCP App 服务（需要 Node.js 20+）：

```bash
agy plugin install https://github.com/lqshow/dsh-wechat-studio
```

重启 Antigravity 后，在对话中直接说 **`打开公众号成稿台`** 即可在侧边栏或全屏画布中打开。

- **默认免额外文本 Key**：直接复用 Antigravity 订阅模型完成改段、起标题、横幅、风格拆解、SVG 动画卡、串推与小红书渐进出图，结果自动写回画布；检测到本机 `agy` CLI 时，全屏视图支持一键后台直跑并切换模型。
- **可选面板直连 API**：右上角也可单独配置自有 OpenAI 兼容 API（Gemini / DeepSeek / OpenRouter / OpenAI），仅存于 Antigravity 专属目录，不影响 DSH 配置。需要独立工作区时设置环境变量 `WECHAT_STUDIO_DATA_DIR` 即可。

### 方式三：独立 CLI 与外部 Agent

需要 Node.js 20+，不装任何宿主即可完整调用：

```bash
# 免安装试用
npx dsh-wechat-studio --help

# 全局安装
npm install -g dsh-wechat-studio
```

<details>
<summary><strong>源码构建、独立本地预览与卸载</strong></summary>

```bash
# 克隆并构建
git clone https://github.com/lqshow/dsh-wechat-studio.git
cd dsh-wechat-studio
npm ci
npm run build
npm run build:antigravity

# 从本地目录安装（按宿主二选一）
dsh plugin --profile desktop add "$PWD"
agy plugin install "$PWD"
```

```bash
# 独立本地预览（模拟宿主，测试数据隔离在 .dev/，浏览器打开 http://127.0.0.1:4173）
npm run dev
```

```bash
# 卸载插件
dsh plugin --profile desktop remove dsh-wechat-studio
agy plugin uninstall wechat-studio
```

</details>

<br>

---

## 全景链路

它不是一堆彼此割裂的小工具，而是一条**数据互通、按段留痕、每步可撤销**的六道工序闭环——内置 **Editorial（纸面编辑部）** 与 **Classic（经典）** 双界面皮肤，复盘实验与个人写作风格会持续回流到下一篇稿面。

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/workflow.gif" alt="公众号成稿台六道工序全链路闭环：01 备稿、02 稿面、03 视觉、04 排版、05 分发、06 复盘与复盘回流" width="100%">

<br>

---

## 六大工坊

### 01 · 备稿与商单闭环

> 动笔之前，把零散灵感、甲方约束与交稿排期拢在手边。

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/prep.webp" alt="备稿页：顶部快捷速记、左侧交稿时间表与商单袋、右侧图文纸条" width="100%">

<table>
<tr>
<td width="50%" valign="top">
  <strong>全局速记 <code>⌘J</code></strong>
  <p>任意页面按 <code>⌘J</code>（macOS）或 <code>Alt+Shift+J</code> 呼出浮窗，支持文字、<code>⌘V</code> 截图、拖拽图片与链接，关闭即回到原编辑选区。</p>
</td>
<td width="50%" valign="top">
  <strong>交稿时间表 × 商单袋</strong>
  <p>按交稿日期排布选题袋；开启「商单」展开甲方要点卡（合作方、卖点、必带项、禁忌红线），支持粘贴原文或导入 <strong>PDF / Word（<code>.docx</code>）</strong> 自动提炼。</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <strong>双轨外部成稿出口</strong>
  <p>既可站内 AI 带料起草或对照写作，也可一键导出确定性<strong>备料单 Markdown</strong> 去 Obsidian / 飞书 / Claude Code 写完，再拖入 <code>.md</code> 原地成稿并继承排期与商单约束。</p>
</td>
<td width="50%" valign="top">
  <strong>100% 离线确定性核心</strong>
  <p>除原文提炼、碎片聚类、带料起草 3 个显式 AI 按钮外，其余速记、归袋、排期占位与商单核对全部纯本地运行，零模型依赖。</p>
</td>
</tr>
</table>

<br>

### 02 · 稿面精修与双层质检

> 只改你指定的段落，每一次改动都留痕、可对比、可撤销。

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/writing.webp" alt="成稿工作区：左侧对话改稿、中间纸面按段精修与组件插入、右侧五印进度与标题候选" width="100%">

<table>
<tr>
<td width="33.3%" valign="top">
  <strong>今日首页 &amp; 复盘回流</strong>
  <p>打开即见今日提醒与待办，同名稿与 7 天未动草稿自动折叠归拢。关联复盘实验后，侧栏顶部提示「本篇带着什么」，一键带入改稿对话。</p>
</td>
<td width="33.3%" valign="top">
  <strong>按段编辑 &amp; 定向改稿</strong>
  <p>导入 <code>.md</code> 直入稿纸，支持单段点击精修、左侧对话定向改段、文内查找替换、飞书图片自动转存，以及审稿版 <code>reimport</code> 影响预检。</p>
</td>
<td width="33.3%" valign="top">
  <strong>版本安全网</strong>
  <p>未保存段落本机自动暂存；随时查看任意一次改稿的逐字 Diff，支持单段退回与整步撤销，放心放手大改。</p>
</td>
</tr>
</table>

<br>

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/quality.webp" alt="朱雀质检与商单核对：正文标红、纸边批注改写与保留、视频装裱卡与右侧甲方要点笺" width="100%">

- **朱雀 AI 味质检**：支持 API 一键在线检测或拖入朱雀 PDF 报告；标红段落直出纸边批注与右侧队列，支持单段改写、多组并发批量处理、逐段看 Diff 或保留原样。
- **零成本本地发布体检**：即时拦下飞书临时图、本地/base64 图、未填占位、空标题或超 64 字标题等阻断项；对 33–64 字标题截断、手机端文字墙、外链、关联商单的**必带信息 / 禁忌红线**与自定义提醒词提供段落级定位（供人工复核，不代表微信审核结论）。

<br>

### 03 · 封面、插图、动画卡与暗房图库

> 从生图、选版、全屏暗房精修到回写正文，所有视觉资产在同一条版本链里流转。

<table>
<tr>
<td width="50%" valign="top">
  <h4>封面印样 &amp; 正文插图展台</h4>
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/cover-inline.webp" alt="封面印样档案：版本缩略条、1:1 裁切安全线、大图检视与原图下载" width="100%">
  <p>
    <strong>封面</strong>：<strong>7 套内置风格</strong> + 最多 <strong>30 套自定义风格</strong>；配套「封面印样档案」，支持 <strong>1:1 次条裁切安全框</strong>、大图检视与提示词复看。<br>
    <strong>插图</strong>：<strong>7 套内置画风</strong> + 最多 <strong>30 套自定义风格</strong>；先分析段落再出图，支持展台聚焦、<strong>单图重画与最近 5 版历史</strong>、大图内 A/B 对比。
  </p>
</td>
<td width="50%" valign="top">
  <h4>纯内联 SVG 动画卡</h4>
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/svg-cards.webp" alt="正文中的 SMIL 动画 SVG 卡片" width="100%">
  <p>
    <a href="docs/assets/svg-card-layouts.png"><strong>12 种版式</strong></a>，支持悬停或方向键预览动画。除概念、步骤、拆解、对比、表格、柱状图、时间线和手机演示外，还能做环形关系、筛选漏斗、金句海报和问答手记。<br>
    100% 公众号白名单内联 SMIL 动画，无外链、无脚本；选择插入段落后，短段落默认在同一节内向前后各扩展最多 3 段。点击「生成素材」可查看原文、改为仅用当前段落或手动勾选，插入位置保持不变。
  </p>
</td>
</tr>
</table>

**图库印样与全屏暗房画布（Contact Sheet & Darkroom）**

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/darkroom.webp" alt="全屏暗房画布：标注图层、局部重绘与整图改写、前后拖动对比滑杆与版本链管理" width="100%">

<table>
<tr>
<td width="33.3%" valign="top">
  <strong>跨文章印样总览</strong>
  <p>按文章聚合封面、插图、正文图与独立「散页」（多图自动收折为扇形印样条）；保留上传原文件名，失效外链朱砂框标出，一键绑定封面 / 插图 / 备稿。</p>
</td>
<td width="33.3%" valign="top">
  <strong>7 大生图引擎</strong>
  <p>内置文生图 / 图生图（<code>2.35:1</code> / <code>16:9</code> / <code>1:1</code> / <code>3:4</code>），覆盖火山方舟、阿里云百炼、MiniMax、Google Gemini、OpenAI、<strong>ChatGPT 订阅通道</strong>与<strong>自定义 OpenAI 兼容接口</strong>；失败任务支持原参数一键重试。</p>
</td>
<td width="33.3%" valign="top">
  <strong>全屏暗房精修</strong>
  <p><strong>标注图层</strong>（框选、箭头、自动编号、马赛克、橡皮擦、文字，与原图分离存储）、<strong>局部重绘</strong>（mask 羽化无痕回贴，涂抹区外像素逐字节不变）与<strong>整图改写</strong>；前后拖动对比，一键「用到文章」同步版本链。</p>
</td>
</tr>
</table>

<br>

### 04 · 公众号排版、装裱组件与直推草稿箱

> 100% 公众号白名单内联样式，纯 JS 零外部依赖引擎，预览所见即发布所得。

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/layout.webp" alt="公众号排版预览：15 套正文皮肤、15 色与自定义配色、开头横幅、配图框、文末标识、信息流预览与推送草稿箱" width="100%">

<table>
<tr>
<td width="33.3%" valign="top">
  <strong>15 套皮肤 × 15 色 + 自定义</strong>
  <p>涵盖标准、杂志、极简、极客、醒目、质感、手账、雅致、卡片、暗夜，以及<strong>画廊、瑞士、报刊、宋韵、黑金</strong>；支持自定义 Hex 主题色、小节英文副标题、开头横幅与<strong>正文 / 信息流双预览</strong>。</p>
</td>
<td width="33.3%" valign="top">
  <strong>出版级装裱组件</strong>
  <p>内置<strong>索引标签卡配图框</strong>（<code>![短标 | 解读]</code> 自适应居中）、<strong>6 套视频装裱卡</strong>（原色钛金属 / 典藏白页 / 悬浮视窗 + 导演监视器 / 田野磁带机 / 放映暗盒 3 套 SMIL 动态硬件装裱）、横滑图集、长图卡、长提示词卡与 <strong>5 套文末收尾印记</strong>（落日余晖 / 刊尾星印 / 余音终止 / 卷终朱印 / 瑞士终符）。</p>
</td>
<td width="33.3%" valign="top">
  <strong>一键复制 &amp; 直推草稿箱</strong>
  <p>零外部依赖本地即时渲染：既可一键复制全文直接粘入公众号编辑器，也可配置公众号凭证把排版正文与封面直接推送至草稿箱。</p>
</td>
</tr>
</table>

<br>

### 05 · 一稿多发与小红书自由画布

> 打磨好一篇公众号母稿，顺手拆成小红书高清图文、串推与通用 Markdown。

<img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/xhs.webp" alt="小红书图文自由设计画布：多版本风格切换、瑞士大字报卡片网格、配图剪裁与整页样式调节" width="100%">

<table>
<tr>
<td width="33.3%" valign="top">
  <strong>10 套风格 + 参考图定制</strong>
  <p>内置自由发挥、瑞士大字报 + 荧光笔、复古科技报纸、Monocle 日系杂志、工业工具说明书、红笔手账备课本、工程实测报告、编辑部杂志画报、黑胶 × 潮流 Zine 与瑞士山岳海报；支持叠加自然语言想法与最多 <strong>10 张参考图</strong>。</p>
</td>
<td width="33.3%" valign="top">
  <strong>无限画布 × 多版同屏对比</strong>
  <p>1080×1440 画板支持单行与网格缩放、点选图层直改字号样式、<strong>10 套配色 × 6 套背景装饰</strong>、无损插图剪裁与单页定向重设计；最多保留 <strong>12 轮设计快照</strong>，支持最多 <strong>4 版同屏对比</strong>。</p>
</td>
<td width="33.3%" valign="top">
  <strong>2× 高清直出 &amp; 多平台派生</strong>
  <p>同步生成标题（≤20 字）、正文与标签；静态页直出 2160×2880 PNG，含动图自动合成整页 GIF（≤10 MB），一键打包 <code>.zip</code>。另支持<strong>即刻 / X 串推</strong>与<strong>知乎 / 掘金 / 博客 Markdown</strong> 派生。</p>
</td>
</tr>
</table>

<br>

### 06 · 排期日历、数据复盘与个人文风

> 排期负责节奏，复盘负责验证，个人技能把有效经验沉淀成下一篇的默认标准。

<table>
<tr>
<td width="50%" valign="top">
  <h4>一周排期日历</h4>
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/schedule.webp" alt="一周排期日历：下一篇倒计时、七日排期与空版占位、过点待确认与待排搜索" width="100%">
  <p>待排稿件支持搜索与就绪筛选，拖拽排期或按天定时；备稿袋的目标日以虚线占位，过点未发自动标红，标记已发时记录真实发表时间。</p>
</td>
<td width="50%" valign="top">
  <h4>数据复盘 &amp; 个人写作风格</h4>
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/insights.webp" alt="数据复盘：编辑部摘要、核心指标、每日阅读趋势、流量来源占比与单篇明细补齐" width="100%">
  <p>导入公众号后台 XLS（数据趋势 / 用户增长 / 单篇明细），按题材与标题套路对比前 7 天表现，把「下一篇试什么」回流到稿面；支持投喂 <strong>1–5 篇过往文章</strong>提炼个人写作口吻，并固化为本地 Skill。</p>
</td>
</tr>
</table>

<br>

---

## 外部 Agent 与 CLI

如果你使用 **Claude Code / Cursor / Codex / WorkBuddy** 等外部 Agent，不必背命令，直接复制下面这段话发给它完成初始化（支持 Skills 的 Agent 也可直接加载 [skills/wechat-studio-cli/SKILL.md](skills/wechat-studio-cli/SKILL.md)）：

```text
帮我全局安装 dsh-wechat-studio（npm install -g dsh-wechat-studio），跑一下 wechat-studio --version 确认装好，再读一遍 wechat-studio --help 和 wechat-studio skills --json；以后我让你排公众号、做小红书图文、做 SVG 动画卡、管个人写作风格或推草稿箱，都直接用 wechat-studio（加 --json）。
```

装好之后，直接用自然语言指挥你的 Agent：

| 想做什么 | 直接这样说 |
| --- | --- |
| **排版预览** | 「把 `article.md` 用质感风 + 松柏金排成公众号 HTML，加开头横幅和文末关注卡，导出给我预览。」 |
| **推草稿箱** | 「先测一下公众号凭证，通了就把 `article.md` 连同 `cover.png` 直接推到草稿箱。」 |
| **转小红书** | 「把 `article.md` 做成一套小红书图文，先列风格让我挑，再导出 2× 高清卡片和文案。」 |
| **提取文风** | 「读一下我这三篇历史文章，总结我的个人写作风格，以后写稿都按这个口吻来。」 |

<details>
<summary><strong>CLI 全部 13 个子命令速查（均支持 <code>--json</code>、<code>--help</code> 与标准输入 <code>-</code>）</strong></summary>

| 子命令 | 作用 | 常用示例 |
| --- | --- | --- |
| `prep` | 管理备稿纸条、选题袋/商单袋与外部 Markdown 原地成稿 | `wechat-studio prep bag create "Cursor 实测" --sponsored --partner "Cursor" --date 2026-11-26 --json` |
| `check` | 零成本发布防踩坑体检（支持 `--bag` / `--article` 商单核对） | `wechat-studio check article.md --bag <bagId> --json` |
| `layout` | 将 Markdown 排成公众号 HTML（支持横幅、配图框、视频卡、文末标识与关注卡） | `wechat-studio layout article.md --style neo --theme forest --banner banner.json --follow-card --out preview.html --json` |
| `svg-card` | 渲染单张公众号 SMIL 动画 SVG 卡片 | `wechat-studio svg-card svg-steps --title "写作流程" --line "收集素材" --line "起草改稿" --out card.html --json` |
| `detect` | 调用朱雀文本检测并定位标红段落 | `wechat-studio detect article.md --json` |
| `cover` | 生成 2.35:1 封面（支持 `--prompt-only` / `--prompt-file` 免生图模型 Key 闭环） | `wechat-studio cover article.md --style felt --out cover.png --json` |
| `draft` | 校验公众号凭证或直接推送排版稿件到草稿箱（`verify` / `push`） | `wechat-studio draft push article.md --article <articleId> --style neo --theme forest --cover cover.png --json` |
| `derive` | 一稿多发（`markdown` / `thread` / `xhs`，支持 10 套风格与 `--out-dir` 导出 2× PNG） | `wechat-studio derive xhs article.md --style vinyl --out-dir ./xhs-out --json` |
| `style` | 管理个人写作风格（`status` / `analyze` / `preview` / `apply` / `restore`） | `wechat-studio style analyze sample1.md --prompt-only --json` |
| `articles` | 管理共享稿件库（`list` / `get` / `import`） | `cat article.md \| wechat-studio articles import - --json` |
| `insights` | 导入公众号后台 XLS 并汇总复盘指标 | `wechat-studio insights summary --range 30 --json` |
| `settings` | 查看或更新工作区配置（作者 / 标语 / 默认排版 / 体检词 / 服务凭证） | `wechat-studio settings set --author "你的名字" --slogan "一句话标语" --json` |
| `skills` | 查看当前生效的技能文件路径（个人覆盖或内置） | `wechat-studio skills --json` |

```bash
# 备稿 → 外部写作 → 原地成稿 → 预检推草稿箱 完整示例
wechat-studio prep list --json
wechat-studio prep note "开头直接拿真实翻车录屏切入" --bag <bagId> --image shot.png --json
wechat-studio prep bag export <bagId> --out brief.md --json
wechat-studio prep bag promote <bagId> --markdown final.md --operation-id <id> --json
wechat-studio draft push final.md --article <articleId> --dry-run --json
```

</details>

<br>

---

## 配置与架构

<details>
<summary><strong>按需配置模型、朱雀质检、7 大生图引擎与图床</strong></summary>

本工具采用 MIT 开源协议；文本模型、质检、生图与图床均使用你自己的账号与额度，API 密钥仅保存在本机 `settings.json`（权限 `600`），界面永不回传明文。

| 服务 | 用途 | 配置入口 |
| --- | --- | --- |
| **DeepSeek Harness 模型** | 改稿、标题、横幅、封面/插图提示词、风格分析与一稿多发 | 在 DSH 宿主配置模型，并在插件中按场景分配槽位 |
| **Antigravity 订阅模型 / 自有 API** | Antigravity 中全部文本协作、风格拆解、小红书与串推 | 默认免额外 Key 直用订阅模型；右上角亦支持配置自有 OpenAI 兼容 API |
| **朱雀 API / PDF 报告** | 在线检测 AI 味或导入 PDF 报告逐段定位 | 「设置 → 朱雀质检」填入 EdgeOne Makers API Key（或环境变量 `ZHUQUE_API_KEY`），或直接拖入报告 PDF |
| **火山方舟 / 阿里云百炼 / MiniMax / Google Gemini / OpenAI** | 封面、正文插图与图库生图 / 局部重绘 | 「设置 → 生图模型」按需切换提供方并填写 API Key |
| **ChatGPT 订阅通道** | 通过本机 OAuth 登录直接调用订阅额度生图 | 「设置 → 生图模型 → ChatGPT 订阅」（凭证仅存于本机） |
| **自定义生图接口（OpenAI 兼容）** | 接入任意兼容 `/images/generations` 的网关、中转站或本地服务 | 「设置 → 生图模型 → 自定义（OpenAI 兼容）」，支持分设封面/插图尺寸、附加 JSON 参数、拉取模型列表、按需开启 `/images/edits` 图生图，亦支持 `OPENAI_COMPAT_API_KEY` 与 `OPENAI_COMPAT_BASE_URL` |
| **Cloudinary 图床** | 转存飞书图片、上传本地图片、图库「用到文章」回写正文 | 「设置 → 图片图床」填写 Cloud Name、API Key、API Secret |

**封面人物与服装**：开源版默认不带人物参考照。如需本人出镜，可在「设置 → 人物形象」上传正脸半身照（需先配置 Cloudinary）或填写公网 HTTPS 图片地址，服装支持沿用参考图、简约纯色上衣或自定义描述。

</details>

<details>
<summary><strong>本地数据目录结构与技能覆盖机制</strong></summary>

所有数据默认存放在 `~/.dsh/wechat-studio/`（可通过 `DSH_HOME`、`WECHAT_STUDIO_DATA_DIR` 或 CLI `--data-dir` 指定路径）：

| 文件或目录 | 用途 |
| --- | --- |
| `index.json` | 稿件索引、当前焦点与全局排版偏好 |
| `articles/<id>/article.json` · `history.json` | 单篇稿件正文与独立改稿历史 |
| `prep.json` · `prep-assets/` | 备稿选题袋 / 商单袋、纸条与本地图片附件（支持 24 小时孤儿清理） |
| `images/` | 图库散页、暗房精修版本链、标注图层与 `images/index.json`（上限 2000 张） |
| `covers/` · `cover-styles/` | 封面印样档案与最多 30 套自定义封面风格 |
| `inline-images/` · `inline-styles/` | 正文插图资产（含最近 5 版历史）与最多 30 套自定义插图风格 |
| `insights.json` · `style-profile.json` | 复盘报表 / 实验记录与个人写作风格档案 |
| `settings.json` | 工作区配置、UI 皮肤偏好与服务凭证（权限 `600`） |
| `skills/` | 用户自定义覆盖技能与复盘沉淀规则 |

**技能本地覆盖**：将同名文件放入数据目录的 `skills/` 下即可覆盖内置提示词，支持 [写作](skills/writer.md)、[标题](skills/headline.md)、[去 AI 味](skills/humanizer.md)、[朱雀流程](skills/zhuque.md)、[开头横幅](skills/banner.md)、[串推派生](skills/repurpose-thread.md)、[小红书派生](skills/repurpose-xhs.md)，以及 [封面技能](skills/linyuebanzi-cover-banner/SKILL.md)、[正文插图技能](skills/linyuebanzi-inline-diagram/SKILL.md) 与 [SVG 动画卡技能](skills/wechat-svg-cards/SKILL.md)。

</details>

<details>
<summary><strong>开发架构、构建命令与发版指南</strong></summary>

```bash
npm ci
npm run build             # 构建 DSH 客户端 dist/client.js
npm run build:antigravity # 构建 Antigravity MCP App 单文件产物 antigravity/studio-app.html
npm run watch             # 监听客户端变更并自动重建
npm run dev               # 启动独立本地预览（http://127.0.0.1:4173）
npm test                  # 运行自动化测试
npm run check:package     # 校验零运行时依赖契约与版本同步
npm pack                  # 构建并打包可安装的 tgz
```

| 目录 | 职责 |
| --- | --- |
| `client/` · `dist/` | React 工作台界面、Editorial/Classic 双皮肤与 DSH 构建产物 |
| `antigravity/` | Antigravity MCP 服务、协作层与单文件面板产物 |
| `src/` | Host 接口、文章流水线、图库暗房、生图/模型适配、排期与 XLS 解析 |
| `bin/` | 独立 CLI 入口 `wechat-studio` |
| `vendor/layout/` | 纯 JS 微信公众号排版引擎（零运行时依赖） |
| `skills/` | 随插件分发的内置写作、视觉与 CLI 技能 |
| `test/` | 核心逻辑、组件渲染与 Host 接口自动化测试 |

Host 接口通过宿主鉴权，页面仅读取凭证配置状态，密钥仅由 Host 本机调用；模型返回的改稿指令全部经过白名单与段号校验。日常质检与标签发版由 GitHub Actions 自动执行，完整发版步骤见 [维护与发版指南](.github/RELEASING.md)。

</details>

<br>

---

## 作者与交流

我是**林月半子**，平时在公众号和小红书分享 AI 工程实践与内容工具。这个「公众号成稿台」最初就是为我自己每天写稿做的——备稿灵感散落、改稿来回搬运、生图精修与小红书一稿多发太耗时间，踩过的坑都一点点做进了这套工作台里。

用得顺手或不顺手，欢迎提 [Issue](https://github.com/lqshow/dsh-wechat-studio/issues) 或 PR，也欢迎加微信交流玩法与需求（备注「**成稿台**」）；如果这套工具确实帮你省下了时间，也欢迎通过 [赞赏页](SPONSOR.md) 请作者喝杯咖啡：

<div align="center">
<table>
<tr>
<td align="center" width="220">
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/wechat-author.jpg" width="172" alt="作者微信：林月半子"><br>
  <sub><b>林月半子</b> · 加好友请备注「成稿台」</sub>
</td>
<td align="center" width="220">
  <img src="https://raw.githubusercontent.com/lqshow/dsh-wechat-studio/main/docs/assets/wechat-sponsor.jpg" width="172" alt="微信赞赏码：林月半子"><br>
  <sub><b>请作者喝杯咖啡</b> · <a href="SPONSOR.md">自愿赞赏支持</a></sub>
</td>
</tr>
</table>
</div>

<br>

---

## 许可证与致谢

本项目采用 [MIT 许可证](LICENSE) 开源。感谢 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 提供插件宿主能力，排版引擎源自 [lqshow/wechat-article-skills](https://github.com/lqshow/wechat-article-skills)（MIT）。

<p align="center">
  <br>
  <sub>Crafted for writers who care about every paragraph · Local-first · MIT</sub>
</p>
