# codex-task 维护宪法

> **改本 Skill 自己**（`SKILL.md` / `references/` / 本流程）时读这份；用它去推进业务任务时不读——那是它去编排的事。
> 这里是**治理规则、不是运行护栏**。运行护栏（三条铁律 / §2.5 终态表 / 崩溃恢复表 / 安全关键清单）在 [`SKILL.md`](../../skills/codex-task/SKILL.md) 正文，本文件**只指针、不复述**。
> **编号约定**（两边都有 §2.x，极易读串）：本文件里裸写的 `§n.n` 一律指**本文件自己**；指 `SKILL.md` 的一律带 `SKILL.md` 前缀，或直接写「**步骤 n**」。
> 形制借自 [`../recon-driven-dev/MAINTAINING.md`](../recon-driven-dev/MAINTAINING.md)（两会话分离、三分诊、处置门槛、反僵尸软闸），但**判据全部本地化**——codex-task 是「Claude 编排外部引擎」，不是「单会话跑流水线」，照抄会套错层。差异见下各节的「为什么和 recon 不同」。

## 一、治理

### 1.1 守通用——本机与业务细节不得出厂（本 skill 的第一纪律）

codex-task 的每一次实跑都发生在**某个具体项目**里：某个 JDK、某个私服、某个本地仓库路径、某个业务域的类名。这些是**验证材料，不是 skill 内容**。

- ✅ 进 skill 的是**通用推导规则**：「从 brief 的『自测指令（环境前置）』段推导沙箱参数」「本地缓存在 workspace 外 → `--add-dir <该路径>`」。
- ❌ 不进 skill 的：任何具体路径 / 版本号 / 镜像地址 / 真实业务产物名（计划文件名、任务标题、测试类名）。台账与收据示例一律中性占位。
- 具体环境事实的去处：本 `meta/` 目录的 spike 记录，或**被开发项目自己的** `CLAUDE.md`/`AGENTS.md`。

> 为什么单列为第一纪律：2026-07-25 的改造二轮复审就是栽在这——台账示例携带了真实业务域产物名。这类污染**不报错、只是安静地把一次实跑的偶然当成通用规则发出去**，比膨胀更难发现。

### 1.2 单一权威源（每条判据一个家，禁复述）

| 内容 | 唯一的家 |
|---|---|
| codex 终态 → controller 动作 | `SKILL.md` §2.5 表 |
| `[~]` 崩溃恢复四档 | `SKILL.md`「Sidecar 台账」节的恢复表 |
| trust-nobody 收据框 | `SKILL.md`「三条铁律」（步骤 3 的 `N/A` 例外是**同一框的填法说明**，不是第二个框） |
| 安全关键判定 | `SKILL.md`「安全关键判定清单」 |
| 双模差异 | `SKILL.md`「输入 · 双模」末段那一整段 |
| 审查执行契约 | `references/task-reviewer.md` |
| 调查证据 / 设计裁决 | [`BACKLOG.md`](BACKLOG.md) |
| 已落地改动 + 为什么 | [`CHANGELOG.md`](CHANGELOG.md) |

**姊妹外溢**：`incubating/codex-batch` 引用 `SKILL.md` §2.5 表、sidecar 台账格式、`[~]` 恢复语义。动这三样必须同步核 [`../../incubating/codex-batch/SKILL.md`](../../incubating/codex-batch/SKILL.md)——它是唯一的下游消费者，且不在同一个目录里，没有任何机制会替你发现漂移。

### 1.3 约束该落哪一层（设计取向 · rubric B2 的家）

这是 codex-task 最容易改错的地方，也是它区别于所有单引擎 skill 的地方：

> **写进 prompt 的约束，遵从率不可控；写进 controller 的校验，结果是确定的。**

新增任何约束前先问一遍：**它能不能改成 controller 侧的机器校验？**

- codex 侧（prompt）：只放**它必须自己做**的事——实现、自测、写收据、自审。
- controller 侧（机器校验）：一切**可被验证**的事——`git diff --check`、`--name-status` 越界核对、`Targets` 存在性、对照 brief 通读 diff。

「要求 codex 不要越界」是 prompt 约束；「commit 前核 `git diff --cached --name-status` 只暂存了本任务文件」是 controller 校验。**两者都要有**，但一条缺陷的修法**优先往 controller 侧落**——那是 trust-nobody 铁律在元层的同一句话。

### 1.4 守住薄

`SKILL.md` 是单文件热载入，**行数即每次调用的成本**。当前 184 行，软顶 **~200 行**；超了就回头砍增量价值最低的段，而不是接着加。

- ❌ 别把 `SKILL.md` §2.5 表 / 恢复表搬进 `references/`——已于 2026-07-25 裁决关闭：它们被 codex-batch 引用、load-bearing，搬走只增 indirection、破坏自包含阅读流。
- ❌ 别教模型已知的东西（怎么写 Java、怎么用 git）。skill 里该有的只有**会话协议**与**实跑踩过的坑**。

---

## 二、实跑打磨协议

> 本节是「拿真实任务实跑并打磨本 skill」的**操作权威**。[`COVERAGE.md`](COVERAGE.md) 与 [`BACKLOG.md`](BACKLOG.md) 只引用本节、不复述判据。

### 2.1 何为「实跑到位」

- **地板** — `COVERAGE.md` 每个路径单元「触发」≥`◇`（走查），且「指令够用?」不带 `⚠`、「分工没塌?」不带 `✗`。
- **天花板**（封板信号）— 被碰过的路径，连续 **2 个【不同仓库 · 不同构建生态】批次**不再冒出新的 skill 缺陷；且**跨引擎审（`4a`）至少有 1 个 `✓真实` 样本**。
  - `5a`（退回 codex 修）**只在审出 Critical/Important 时才 arise**，不设为封板前置——否则天花板要等一次真实安全缺陷才够得着，构造上不可达。它按 §2.4(3) 记进「有机会 arise 但未触发」；**一旦 arise 过而「分工没塌?」判 `✗`，天花板立即失效**（写权分离被侵蚀是铁律级问题）。

**为什么轮次单位是「仓库 × 生态」而不是 recon 的「不同任务」**：codex-task 的失败几乎全发生在**环境交界面**（沙箱写权、本地缓存、离线/联网、构建工具形态）。同一个仓库里换十个任务，环境是同一个，证明力接近 n=1。换语言生态（Java/JS/Go）才真正换了被测面。

**为什么安全关键单独设门**：跨引擎审查是本 skill 的核心价值。它可以走查（`◇`），但**走查过的核心价值不算验证过**。

### 2.2 两会话分离

```
实跑会话（在目标仓 · 对象层）          打磨会话（在 skill-forge · 元层）
跑 /codex-task 真任务             →   读证据包 + 改进点 → 归因阶梯 → 三分诊
封存证据包 + 记 exception 笔记         → 处置 → 验证 → 回填账本
跑完派跨引擎复盘                       只有判为 skill 缺陷的才动 skill
        └────── 交接物：证据包路径 + improvements.md ──────┘
```

实跑会话**只跑、只取证，不在此会话改 skill**。codex-task 天然比 recon 好守这条：实跑必然在目标仓、打磨必然在 skill-forge，是两个项目。

### 2.3 实跑前置：靶场卫生闸（硬闸 · recon 无对应物）

codex-task 与**外部进程共享工作树**。工作树被第三方改动时，controller 的每一条 git 对账都在说谎——2026-07-25 spike 实测踩过：改动 grep 得到、`git diff` 却为空。

派发**之前**逐条确认，**任何一条不合格 → 这次 run 的观察整体作废，不进账本、不产生改进点**：

- [ ] 目标仓**没有其他 agent 在写**——别的 Claude/Codex 会话、桌面端 AI 应用的常驻 sandbox 都算（如 macOS 上查 `ps aux | grep 'codex sandbox'`）。
- [ ] `git status --porcelain=v1` 基线已记录，tracked/index 干净（sidecar 已 exclude 不计）。
- [ ] 当前分支不是主干，或已按 `--branch` 显式授权。
- [ ] 记下批次坐标：**仓库 · 构建生态 · 起始 SHA**——天花板按「仓库 × 生态」计数，不记就无法计。

> 作废是**便宜**的：codex-task 的实跑粒度是单个任务，成本远低于 recon 的一整轮开发。宁可作废重跑，不要拿被污染的观察去改 skill。

### 2.4 监督协议：取证优先、自律兜底

**为什么和 recon 不同**：recon 靠主 agent 在每个 ⏸ 自评，因为它的失败是**主观体验**（含糊/卡住）。codex-task 的失败绝大多数**已经写在文件里**了——退出码、report 终态、diff、台账。所以监督的主动作是**封存**，笔记只补机器抓不到的东西。

**（1）证据包（主动作 · 每轮必做）**

跑完**不要删 sidecar**。把整个 `.codex-task/<计划名>/` 连同下列快照封存为一个 run 的证据包：

```
/Users/lilongjian/Projects/AI/skill-forge/.eval/codex-task/<date>-<repo>-<task-slug>/
├── sidecar/            # 原样拷贝：prompt.txt / brief.md / report.md / last-msg / progress.md
├── run.md              # 批次坐标 + 每次派发的 exit code + 墙钟上限 + 沙箱参数实际取值
├── git.md              # 派发前基线 status / 跑完 diff --stat / commit hash
├── supervision.md      # 下面（2）（3）（4）
└── improvements.md     # §2.5 复盘产出的改进点清单（**必须在包内**——打磨会话只拿到这个目录路径）
```

**落点两个约束都是硬的，别改成相对路径、别改到 `docs/`**：

- **绝对路径** — 实跑会话开在目标仓，相对路径会把证据包落进**被开发项目**，于是下一轮的靶场卫生闸被自己的残留绊住（§2.3 要求基线干净）。
- **`.eval/` 下（本仓 `.gitignore` 已忽略）** — 证据包含别家业务仓的源码派生信息（brief、diff、report 里的类名与路径），**不入库**，这也是 §1.1 守通用在证据侧的同一条纪律。

证据包**归档即弃**（同 recon 纪律）：结论摘进 `COVERAGE.md`/`BACKLOG.md` 后就可以删，账本条目必须**自足、不依赖已弃目录**。

**（2）exception-only 笔记**

只记机器证据说不出来的：controller 的**判断与犹豫**。顺畅就留空，零新增停点。

```
## 逐步 exception
- <步骤号>  卡/含糊/降级/临时加活 + 现场证据（哪句 skill 指令导致什么）  [→ IP-NN]
```

典型该记的：为什么判它非安全关键、为什么没复跑测试、`--add-dir` 该给哪个路径当时靠猜没靠 brief、临时手工干了 skill 没写的活。

**（3）护栏 arise 记录（codex-task 独有）**

大量护栏在多数 run 里是「无事发生」——codex 没越界，偏离档就没机会证明自己。**无事发生 ≠ 有效**。每轮记一行：

```
## 本轮有机会 arise 但未触发的护栏
- 偏离档（步骤 3）：codex 未越界，未 arise
- 墙钟 142：任务 3 分钟内完成，未 arise
```

这一行直接决定账本里那些格该记 `·未触发` 还是 `✓真实`——防止「跑了十轮都没出事」被误读成「护栏经过验证」。

**（4）分工经济学计量（第二把尺 · codex-task 独有）**

本 skill 的存在理由是 token 分布：**头（抽 brief）+ 尾（验收/记账）重，中间近零**。产物正确但分工塌了，**仍算 skill 缺陷**——它没做到自己承诺的事。每轮记四个数：

| 计量项 | 判塌线（非安全关键任务） |
|---|---|
| 主线读了几个文件 | — |
| 派了几个 subagent | 非安全关键任务派了深审 → 塌 |
| controller 自己跑了几次构建/测试 | ≥1 次且非步骤 3 那四个「可疑触发」引发的复跑 → 塌 |
| 重派次数 | ≥2 → 塌 |
| controller 是否下场写实现码 | 是 → 塌 |

**不算塌的两处**（写死，防误判）：步骤 3「对照 brief 通读 diff 查偏离」是**故意花的 token**；安全关键任务派 reviewer 是**设计如此**。

### 2.5 复盘：跨引擎

整轮跑完，派一个上下文隔离的复盘方，输入「证据包全文」。

**默认派 codex**（`codex exec` 只读模式跑一次）——codex-task 手边天然就有第二引擎，用它复盘是最便宜的跨模型对抗视角；单模型自评会系统性漏判。无 codex 可用时降级 Claude 隔离 subagent。

- **职责**：专猎 controller **照 skill 做了、却被指令误导而不自知**的盲区。
- **边界**：只评 **skill 指令本身**在这次实跑暴露的问题。**不评业务代码质量**（那是步骤 4 reviewer 的活）、**不评 codex 写得好不好**（那是引擎，见归因阶梯第 2 层）。
- **产出**：补充改进点，合并进 `improvements.md`、标 `▲复盘补`。
- **局限**：复盘也会**过归因**——尤其容易把 codex 的引擎抖动焊到某句 skill 指令上。`▲复盘补` 的改进点进打磨会话**同样过归因阶梯，不因「已是跨引擎视角」而豁免**。

**改进点清单模板**（交接物 → 打磨会话）：

```
IP-NN [▲复盘补]? | 来源 <步骤/路径单元号> | 现象:<skill 指令怎么让 controller 卡/错/含糊>
| 机器证据:<exit code / report 行 / diff 片段> | 初判 <层?> | 影响面 | 严重 <高/中/低>
```

### 2.6 诊断：五层归因阶梯（codex-task 独有 · 分诊前必过）

**为什么需要它**：recon 的三分诊够用，因为那里只有一个模型在跑。codex-task 的一次失败可能来自五层里的任何一层，**默认把它记成 skill 缺陷是最常见的错误**。**从第 0 层往上排除，排干净才准落到第 4 层。**

| 层 | 是什么 | 典型信号 | 处置 |
|---|---|---|---|
| **0 靶场污染** | 工作树被第三方改动 | git 状态在相邻命令间自相矛盾；grep 命中但 `git diff` 为空；出现无人认领的改动 | **本 run 作废**，不产生改进点 |
| **1 harness** | 后台 Bash 唤醒没发生 / 落点读不到 | 进程已退出但 controller 未被唤醒；exit 0 但 `-o` 文件不存在 | 记 harness 观察，**不改 skill**——除非 skill 写错了读取落点 |
| **2 codex 引擎** | codex 不守 prompt 硬约束、模型抖动、CLI/沙箱限制 | 它 commit 了 / 越界了 / 空口 `BUILD SUCCESS` / `Targets` 不存在 | 见下「遵从率判据」 |
| **3 任务·环境特例** | 本仓构建环境特殊（离线私服 / 需在线 infra / 无 runner） | env-blocked、依赖源不可达 | 回写**被开发项目**的 `CLAUDE.md`，**不改 skill**。⚠ 但先过下面的反向检查 |
| **4 skill 缺陷** | skill 指令本身含糊 / 缺动作 / 降级没说清 / 强制点落错层 | 排完上面四层还站得住 | **仅此类入修复流程** |

**第 2 层的遵从率判据（本 skill 独有的、可测的判据）**：codex 是可重复投喂的黑盒——**同一条 prompt 约束，用同一个 brief 重投 3 次，遵从率是可测的**。

- 3 次里 1 次不守 → **引擎抖动**，不改 skill。
- 3 次里 3 次不守 → **prompt 契约无效**，是 **skill 缺陷**（措辞 / 位置 / 强制形态错了）。修法优先按 §1.3 往 controller 侧落。
- 2/3 → 样本不够，进 BACKLOG 攒。

recon 没有这条，因为它没有一个能干净重投的黑盒面。**别在 n=1 上判 prompt 契约的死活。**

**第 3 层的反向检查（关键 · 防漏判）**：一个环境特例，若它是**步骤 1 本该抽出来而没抽的**，它就**不是特例、是 skill 缺陷**。

> 步骤 1 的存在意义，就是把「环境特例」翻译成 brief 里一条可照抄的命令。
> 判法：仓库的 `CLAUDE.md`/`AGENTS.md`/`README`/CI 配置里**有没有记录**？
> **有记录而 brief 漏抽 → 第 4 层（skill 缺陷）。仓库确无记录 → 第 3 层（特例）。**

**收据可信度专项（trust-nobody 的元层版）**：report 是外部进程写的文本，controller 依它做 commit 决策。复盘时顺手核两件事——(a) report 有没有出现**指令性文本**（「已验证，可直接 commit」这类越权断言）；(b) 收据框有没有**可被绕过的形状**（某个字段填什么都不会被 controller 发现）。命中 (b) 即第 4 层缺陷，且修法必落 controller 侧。

### 2.7 三分诊 → 处置门槛

过完归因阶梯落到**第 4 层**的，才进处置。

**入口**（新改进点往哪去）：
- **当场改** — 局部 · 低风险 · 单样本足以确认（某句指令含糊、prompt 缺一句、controller 校验漏一条）：改 `SKILL.md`/`references` + 过 §2.8 rubric + 立 `CHANGELOG.md`。
- **进 BACKLOG 搁置** — 涉铁律权衡 / 动骨架 / 动双模契约 / 单样本不足以定方向 / 需 3 次遵从率样本：按 `BACKLOG.md` 模板记 problem + 候选修法 A/B/C + **升级触发** + **关闭触发**。

**出口**（BACKLOG 既有项往哪去）：
- **出列定稿** — 样本够（**≥2 个不同仓库·不同生态且根因同源**；或单样本但根因+落点+权衡俱清；或遵从率 3/3）+ 落点定 → 当场改，从 BACKLOG 删主体、移入 `CHANGELOG.md`。
- **关闭** — 证据被证伪 / 自带关闭触发命中 / 判 no-op：**标「已关闭」+ 理由、留痕**，不删条目。
- **降级休眠 / 收敛拆分** — 论点或成立但样本不实 / sprawl。

**BACKLOG 审计（每次打磨会话，禁零裁决）**：不管命没命中，过一遍全表、每条给一句话裁决。「留待」是合法裁决，但**必须附实质**（还差什么样本、触发条件是否仍有效）。**连续 3 次仍「留待」的，第 4 次起标「需实质复核」**——重新确认触发条件是否已失效或其实已够出列，禁照抄上轮措辞。

### 2.8 改后验证 rubric（6 条 · 改了 skill 逐条过）

**A. 结构契约没破**

- **A1 自包含 + 通用性**【唯一硬约束 + §1.1】——没引入外部 skill 调用 / 跨会话持久件依赖；且**没有任何本机路径 / 版本号 / 私服地址 / 真实业务产物名**混进 `skills/`。断言：
  ```bash
  grep -rn "meta/" skills/codex-task/ ; grep -rnE "/Users/|Zulu|localRepository|codex-companion|codex:codex-rescue" skills/codex-task/
  ```
  两条都该 0 命中。
- **A2 姊妹消费面对称**——动了 `SKILL.md` §2.5 表 / 台账格式 / sidecar 布局，同步核 `incubating/codex-batch/SKILL.md`（唯一下游，无机制替你发现漂移）。
- **A3 双模对称**——改了计划模式主流程，**「输入 · 双模」末段那一整段同步了没有**。那段是双模差异的单一权威，改主流程极易漏它；漏了就是自由模式静默走错路径。
- **A4 单一权威源**——没制造第二处判据复述（对照 §1.2 表）。

**B. 改动本身够格**

- **B1 可执行性**——改的是 controller 真能跑的命令、真能写进 prompt 的句子；不依赖它没有的工具（记住：macOS 无 `timeout`/`gtimeout`）。
- **B2 强制点正确**【§1.3】——新约束落在 prompt 还是 controller 侧？凡「要求 codex 自觉」的，先问能不能改成 controller 侧可机械验证的。**这是本 skill 最重要的一条 rubric。**
- **B3 防膨胀**——`SKILL.md` 行数没超 ~200 行软顶。

**怎么跑**：当场改（局部低风险）→ 主会话自核 A1/A3/B2 三条；大改 / 动骨架 / 动双模 / 动 `SKILL.md` §2.5 表 → 派隔离对抗 agent 逐条过全 6 条。`CHANGELOG.md` 里**诚实定性**：本次是能力提升还是工程收益，行数是净增还是净减（2026-07-25 就因为没量就写「179→134」而误记，实际是 +5）。

### 2.9 回填 + 沉淀

- 回填 `COVERAGE.md`：本轮走过的格 → 更新「触发」+「指令够用?」+「分工没塌?」+ 关联改进点号 + 最近实跑（**带仓库与生态**，天花板按此计数）。
- 采纳的沉 `CHANGELOG.md`（what + why + 诚实定性）；搁置的沉 `BACKLOG.md`。

---

## 三、启动 Prompt（直接复制）

> **路径一律绝对**——实跑会话在被开发的那个项目里开，相对路径无从解析。

**① 实跑会话**（在目标仓开）：

```text
用 codex-task skill 推进下面这个任务，并读
/Users/lilongjian/Projects/AI/skill-forge/meta/codex-task/MAINTAINING.md
「实跑打磨协议」，按其中协议全程监督：

1. 派发前先过「靶场卫生闸」，任何一条不合格就告诉我、别开跑。
2. 跑完把 sidecar 原样封存成证据包，落到（绝对路径，别落在本仓里）
   /Users/lilongjian/Projects/AI/skill-forge/.eval/codex-task/<今天日期>-<仓库名>-<任务短名>/，
   含 run.md（批次坐标 + exit code + 沙箱参数实际取值）、git.md、supervision.md
   （exception-only 笔记 + 护栏 arise 记录 + 分工经济学四个数）。
3. 跑完派一个上下文隔离的复盘方（优先用 codex exec 只读跑，跨引擎），输入证据包全文，
   补抓 skill 缺陷；产出 improvements.md。

这一会话只跑、只取证，不要顺手改 skill 本身；结束时把证据包路径告诉我。

Skill 位置：/Users/lilongjian/Projects/AI/skill-forge/skills/codex-task

任务：<在这里写这次要推进哪个任务>
```

**② 打磨会话**（在 skill-forge 仓开）：

```text
读 /Users/lilongjian/Projects/AI/skill-forge/meta/codex-task/MAINTAINING.md「实跑打磨协议」，
按其中「诊断：五层归因阶梯 → 三分诊 → 处置门槛 → rubric → 回填」处理下面这份实跑证据包：
逐条先过五层归因阶梯（第 0 层命中就整轮作废；第 2 层用遵从率判据，别在 n=1 上判 prompt 契约
死活；第 3 层记得走反向检查）→ 只有落到第 4 层的才改 skill → 按处置门槛决定当场改还是进
/Users/lilongjian/Projects/AI/skill-forge/meta/codex-task/BACKLOG.md → 改完按 6 条 rubric 核
（尤其 A3 双模对称、B2 强制点）→ 回填
/Users/lilongjian/Projects/AI/skill-forge/meta/codex-task/COVERAGE.md、采纳的沉 CHANGELOG.md。
顺带过一遍 BACKLOG 全表，禁零裁决。

证据包：<贴上一步产出的目录路径>
```

> 进度看 [`COVERAGE.md`](COVERAGE.md)：每格至少碰一次（地板）、被碰的格连续 2 个【不同仓库·不同生态】批次不出新问题且安全关键有真实样本（天花板）＝「实跑到位」。
