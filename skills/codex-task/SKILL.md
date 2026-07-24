---
name: codex-task
description: codex 全包实现并自测,Claude 只做头尾 + 安全关键任务跨引擎审查;工具无关推进实现计划中的单个任务。**本 Skill 不自动触发，由用户显式调用。**
---

用「Claude 头尾 + codex 逐任务实现并自测」的分工,落地实现计划中的一个任务。**目标:把 Claude token 花在头(抽 brief)、尾(裁决/记账)和少数安全关键任务的审查上,中间非关键任务近乎零介入。** 计划来源**工具无关**:superpowers / recon-driven-dev / 未来任意工具产出的计划都能喂进来。

## 分工总则（本 Skill 的核心）
- **Claude = 头 + 尾 + 少数关键任务**:抽 brief(头)、裁决与记账(尾)、安全关键任务的跨引擎审查。
- **codex = 逐任务全包**:实现 + **write 模式自测** + 自审,写详细 report,**不 commit**。
- 非安全关键任务:Claude 中间**不逐任务深审、不逐任务跑构建**,只瞄一眼 codex report 的收据 + 几条 git 最小验证,几 k token。

## 三条铁律
- **writer ≠ reviewer 且不同引擎**:codex 写、Claude 审——不只角色分离,是引擎分离。安全关键任务必须由不同引擎(Claude)审。
- **trust-nobody 收据**:codex 必须自测并贴**工具原生**结果——`Verification command`(完整命令)+ `Exit code` + `Targets`(测试类/文件/package/suite/check 名)+ `Summary`(工具原生摘要)+ `Tests run: N`(工具可靠提供计数时填 N,否则 N/A)。**Java/Maven 下** `Targets` 即测试类名、`Tests run: N`(N>0 全过)为自然形态;JS/Go/Rust 等据其工具填。不接受空口 `BUILD SUCCESS`。
- **reviewer 只审不改;codex 不 commit**:commit 由 controller 集中做(trust nobody 的最后一道)。
- **human checkpoint**:codex 终态按 §2.5 表处理;凡「硬停」项(`DONE_WITH_CONCERNS`/`NEEDS_CONTEXT`/`BLOCKED`/校验失败),或安全关键审查报 Critical/Important 时,停下把发现 + 裁决呈现给用户。

## 输入 · 双模

| 调用 | 模式 | 说明 |
|---|---|---|
| `/codex-task 5` | 计划模式 | 执行已定位计划的**任务 5** |
| `/codex-task next` | 计划模式 | 从 sidecar 台账接**下一个未完成任务** |
| `/codex-task "把 X 抽成 helper"` | 自由模式 | 单个有界任务,**无计划/无台账**,一次性 |
| `--plan <path>` | 修饰 | 显式指定计划文件(跳过自动探测) |

判定:数字 → 任务号;`next` → 接续;其余文本 → 自由任务。**主力是计划模式。**

**自由模式**复用执行流程步骤 0、2–5,但:**步骤 0 只做分支安全 + 工作区 baseline + 安全关键判定**,跳过 sidecar exclude、台账读取/初始化、`[~]` 恢复(自由模式无计划、无台账、无 sidecar);**跳过步骤 1「抽 brief」**(brief 即用户描述,controller 稍作结构化);**步骤 2 的 prompt 用结构化任务描述(即用户请求)替代 brief 文件引用,写临时 prompt 文件走 codex exec stdin;report 经 `-o` last-msg 文件回传,controller 从该文件读**(无 `<N>`/`<计划名>`、无 sidecar `task-<N>-report.md`);**步骤 4** 派 subagent 审时,任务要求同样用**内联任务描述**替代 `task-<N>-brief.md` 路径;**跳过步骤 6 的台账更新**(仍照常 commit)。安全关键自由任务**原则上禁用 `--lite`**;用户坚持跳审时,把「风险接受」写进 **`-o` last-msg report + 最终回执**(自由模式无 ledger、无 sidecar 文件)。其余分工、收据、安全关键审查、软交接不变。

## 计划定位（工具无关）
- `--plan <path>` 优先;否则自动探测常见位置(`docs/superpowers/plans/*.md`、`docs/recon-driven-dev/*/tasks.md`、`docs/*/tasks.md` 等)+ 最近修改。唯一候选 → 确认即用;多个/模糊 → **询问用户**。
- 任务解析用统一正则匹配任务头:`^#{1,4}\s*(任务|Task)\s*N\b`(兼容 recon `## 任务 N` 与 superpowers `### Task N`,大小写不敏感)。

## Sidecar 台账（自带,不碰源计划）
位置:`<计划目录>/.codex-task/<计划名>/`,含 `progress.md` + `task-<N>-brief.md` + `task-<N>-report.md`。**不写入源计划文件**(不同工具对计划的所有权不同)。

`progress.md` 格式:
```markdown
# codex-task 进度 · <计划文件路径>

- [x] 任务 1 · <任务标题>
      commit a1b2c3d · tests FooServiceTest(Tests run: 8) · review n/a(非关键)
- [~] 任务 2 · <任务标题>
- [ ] 任务 3 · ...
```
`[ ]` 待办 · `[~]` 进行中 · `[x]` 完成。`next` 读此表挑第一个非 `[x]`。跨 superpowers/recon/未来工具统一。

**`[~]` 崩溃恢复**(commit 与写台账间中断 → 代码已提交但台账仍 `[~]`;`next`/codex-batch 选新 `[ ]` 前先按此恢复,不盲目重派):

| 现场状态 | 恢复动作 |
|---|---|
| 工作区有本任务 partial diff | 读 report,继续或请求裁决,**不重头派发** |
| 工作区干净、最近 commit **message 明示任务号 且 `git show --name-only` ⊆ report 改动清单** | 仅补写 commit hash + 标 `[x]` |
| 工作区干净、找不到匹配 commit | 标「状态不明」,停车请用户确认 |
| report 缺失 / 验证证据不完整 | **禁止自动补 `[x]`**,重新验证或停车 |

## 执行流程

### 0. 前置检查
- **分支安全 + `--branch` 授权**:处于 `main`/`master`/`prod` 且**未给 `--branch`** → **停下**要求用户提供。给了 `--branch <name>` = 用户**显式授权在主干上创建/切换**:分支不存在则 `git switch -c <name>`、已存在则切到它;**dirty worktree / detached HEAD / 托管 worktree 下不切,只报告限制**。**绝不无授权自动切**。解析顺序:**先解析 flags,再用剩余 positional** 判断数字 / `next` / 自由任务。
- **Sidecar 本地状态**:把 `.codex-task/` 规则**幂等写入**该仓库 exclude 文件——用 `EXCLUDE_FILE="$(git -C <repo> rev-parse --git-path info/exclude)"` 定位(linked worktree 下同样正确,**勿手拼 `.git/info/exclude` 路径**),规则只出现一次,再 `git check-ignore -v <sidecar 文件>` 确认生效。台账是**本地 controller 状态**,不进产品 commit——由此它对下方基线不可见、也不被 `ls-files --others --exclude-standard` / reviewer 的 untracked 采集捞到。
- **台账首跑初始化**:台账不存在时,用「计划定位」的任务头正则解析计划、生成 `progress.md`(所有任务置 `[ ]`),再继续。不假设 `progress.md` 已存在。
- **工作区所有权基线**:派发前记录 `git status --porcelain=v1`。默认要求 tracked/index 干净(sidecar 已 exclude 不计);**目标文件与既有未提交改动重叠 → 停车请用户裁决,绝不自动合并或提交**。
- 读台账,确认目标任务未 `[x]`(已完成则提示、不重复);**遇 `[~]` 先按「`[~]` 崩溃恢复」表恢复,再继续**。
- **判定是否安全关键**(清单见下)或用户加了 `--secure`。
- **并发约束(运行假设,暂不加锁)**:同一仓库同一时刻只跑一个 codex-task/codex-batch controller,且**该 workspace 不能有其他 agent 在写**(别的会话、桌面端 AI 应用的常驻 sandbox 都算)——否则工作树会在 controller 眼皮下变动、git 对账全乱(实测踩过:改动 grep 得到却 `git diff` 为空)。除 `git status` 基线要干净,拿不准就查有无其他 agent 进程占用本 workspace(如 macOS 上 `ps aux | grep 'codex sandbox'`)。

### 1. 提取任务 brief（无脚本、工具无关）
主线 Claude 读定位到的计划,把该任务整段 **verbatim** 抽进 `task-<N>-brief.md`,并补**跨任务上下文**(前序任务已落地、本任务要用、但 brief 不含的接口签名/常量/依赖)。台账标 `[~]`。文件交接,避免污染主线上下文。

- **「自测指令（环境前置）」段(有则必带,防自测卡环境)**:先在仓库 `CLAUDE.md`/`AGENTS.md`/`README`/CI 配置里找**已记录的、经验证的构建·测试命令或环境前置**(构建工具/运行时版本、依赖源与离线标志、单模块/单测跑法等)。
  - **找得到** → 抽成一条**可直接照抄的完整命令**写进 brief,明令 codex「优先照此自测」。
  - **找不到** → 在 brief 里**显式声明"本仓未记录自测环境"**,要求 codex 自行从 CI/README 探测、跑本任务相关测试,并在 report 报告它**实际所用的命令与环境**。
  - 宁可显式写"未知、需 codex 自查"也不留空——环境前置缺失又靠盲猜,是自测卡死的头号原因。

### 2. 派 codex 实现 + 自测（controller 后台 Bash 跑 codex exec）
controller 用**后台 Bash 直接跑 `codex exec`**(不经任何子代理/转发壳)。**后台 Bash 是 harness 原生跟踪的:codex exec 进程一退出,controller 自动被唤醒**——通知不再丢失,这是本 skill 不再「卡住」的机制根基。派发即 `run_in_background: true`,不按任务时长分流(轻重任务同一条路)。

墙钟兜底用 `perl`(**macOS 无 `timeout`/`gtimeout`**,codex exec 自身也无超时参数;perl 各平台自带)。命令骨架:
```bash
perl -e 'alarm shift @ARGV; exec @ARGV' <上限秒数> \
  codex exec --sandbox workspace-write --cd <仓库根> \
  <沙箱写权推导,见下> \
  -o <sidecar>/task-<N>-last-msg.md - < <sidecar>/task-<N>-prompt.txt
```

**沙箱写权推导(工具无关,不写死任何路径)**——从 brief 的「自测指令(环境前置)」段推导:
- 构建工具的本地缓存/仓库**在 workspace 外** → `--add-dir <该路径>`(路径读自项目记录的配置,不猜默认值);
- 自测需拉远端依赖(私服/registry) → 加 `-c sandbox_workspace_write.network_access=true`;**本地缓存齐全则优先离线、不开网**(缓存预热后离线可跑通,开网只作缺件回退);
- 项目未记录环境 → 不加特殊参数,要求 codex 自探并在 report 报告所用命令与环境。

**prompt 写入 `<sidecar>/task-<N>-prompt.txt`(codex exec 从 stdin 读),必含**:
- 一句话任务定位 + brief 文件路径("只读这个 brief,别读整个 plan")
- 工作目录(仓库根)、当前分支(**勿切换**)
- 指向仓库根 `AGENTS.md`(语言/注释/版本约束)
- **跨任务上下文**(见上)
- 硬约束:实现后**必须自测**——brief 有「自测指令(环境前置)」就**优先照抄**、离线优先;brief 声明未记录环境时,**自行从 CI/README 探测**后再跑并在 report 报告所用命令与环境。report 按通用收据框贴 `Verification command`/`Exit code`/`Targets`/`Summary`/`Tests run`(工具能给计数才填 N);**禁止 `git add/commit`**;做代码级自审
- **自测止损(防卡环境,必写进 prompt)**:自测**最多 2 次尝试**;若因环境(运行时版本不符、依赖源不可达、本地缓存缺件)跑不通,**严禁循环重试**——降级为**仅编译验证**(`test-compile`/`compile` 等),收据如实标 `Tests run: N/A` + `Reason: env-blocked` + `Risk: <中/高>`;若连编译都因环境失败,**立即返回 `BLOCKED`** 并附已完成改动清单 + 具体卡点,交回 controller,不空转。(单条命令挂死另有外层 `perl alarm` 墙钟兜底,不靠 codex 自觉。)
- **文件范围（放宽)**:默认只改 brief 列出文件,**允许新增/修改直接相关的测试/fixture/类型声明**;其它越界须在 report 单列原因 + 返回 `DONE_WITH_CONCERNS`
- **计划模式**:report 写到 sidecar `task-<N>-report.md`,末尾回一行终态(`DONE` / `DONE_WITH_CONCERNS` / `NEEDS_CONTEXT` / `BLOCKED`)+ 改动清单 + **完整收据(见铁律通用收据框)** + 一句自审。**自由模式**:无 sidecar,report 直接写 `-o` 指定的 `last-msg` 文件,controller 从那里读
- **明确这是实现+验证任务,不是只读诊断**——要求 codex 正常写文件、编译、跑测试(`--sandbox workspace-write` 已给写权,但 prompt 里别写「只读/只诊断/别改代码」,那会诱导 codex 自我设限)

派发后 controller **不干等、不轮询**:codex exec 进程退出即被 harness 自动唤醒,然后读 `task-<N>-report.md`(计划模式)或 `-o` last-msg(自由模式)+ 进程退出码,按 §2.5 取动作进步骤 3。旧派发链「收不到 DONE 通知、拿到空返回」的整类问题已随机制消除,无对账脚本、无 job JSON 兜底。

### 2.5 Codex 终态 → controller 动作(单一真相,codex-batch 引用本表)

终态取自 report 末行 + 进程退出码(`0` 正常;`142`=perl 墙钟杀,即 128+SIGALRM,疑挂死;其它非 0=异常)。

| Codex 终态 / 进程状态 | controller 动作 |
|---|---|
| `DONE`,退出码 0 | 进收据验证(step 3) |
| `DONE_WITH_CONCERNS` | 硬停,呈现发现 + 建议 |
| `NEEDS_CONTEXT` | 硬停,补齐上下文后重新派发 |
| `BLOCKED` | 硬停,报告阻塞条件 |
| `BLOCKED` 因 env-blocked(自测/编译卡环境) | 硬停,核对环境前置:brief 给漏了/仓库有记录 → 补进 brief 重派;仓库确未记录 → 让 codex 报告卡点、必要时交用户确认环境,勿让 codex 盲猜空转 |
| 退出码 `142`(perl 墙钟杀,疑挂死) | 审计实际 `git diff`,标 partial,**禁止直接 commit**;查卡点(常是单条自测命令挂死),必要时缩短命令/补环境前置重派 |
| 进程非 0 退出且**工作区无改动** | 报失败,**不自造替代实现** |
| 进程异常/被杀但**有改动** | 先审计实际 `git diff`,标记 partial,**禁止直接 commit** |

### 3. 收据确认 + commit 前最小机器验证（controller 必做,低 token）
```bash
git diff --check      # 冲突标记 / 坏空白
git status --short     # 改动是否越界
```
+ **对照 brief 通读 `git diff`(每个任务都做,补「查偏离」缺口)**:controller 亲自扫一遍改动,核对**只做了 brief 要的事**、无夹带无关改动、无悄悄的行为变更——不派 subagent、不重跑构建,几 k token;非安全关键任务也不省(这是「Claude 尾验收:看差异、查偏离」的一环,越界靠此拦而非只靠 codex 自报)。
+ 确认 report 的 `Targets`**确实存在或可执行**(测试文件/package/suite/check 名,非仅 Java 测试类);测试成本低或 report 可疑(`Targets` 可疑/不相关、`Exit code` 非 0、改动越界、`DONE_WITH_CONCERNS`)→ **复跑**本任务相关测试。非安全关键任务不逐个复跑——省 token。
- **`Tests run: N/A` 例外**:docs / 纯配置 / 删死代码 / 类型声明调整类任务,收据仍用**完整框**、仅 `Tests run` 填 N/A:
  ```
  Verification command: <完整命令>
  Exit code: <整数>
  Targets: <文件/package/suite/check 名>
  Summary: <工具原生摘要>
  Tests run: N/A
  Reason: docs-only / config-only / no applicable test target
  Risk: <低/中/高>
  ```
  **行为变更类任务仍须**新增或运行至少一个相关测试。

### 4. 安全关键任务:跨引擎审(读 `references/task-reviewer.md` 自派 subagent)
- 安全关键 / `--secure` → **读 `references/task-reviewer.md` 模板,自己派 general-purpose subagent 结构化审 codex 写的码**。这是"Claude 审 codex 写的码",引擎分离字面成立(writer=codex ≠ reviewer=Claude subagent)。填充模板时:
  - **改动范围**:默认工作区未提交改动(codex 未 commit);先收集 untracked,把这些路径显式列入 prompt 并要求 subagent `Read`。
  - **任务要求**:本任务 `task-<N>-brief.md` 路径(自由模式用内联任务描述),作 plan-alignment 对照。
  - **自测结果**:codex report 的**完整收据**(`Verification command`/`Exit code`/`Targets`/`Summary`/`Tests run`),reviewer 不重复构建。
  - **审查重点(focus)**:把下方「安全关键判定清单」命中的条目作为 focus 传入,要求逐条对照。
- 非安全关键 → **跳过深审**,只凭第 3 步收据。
- `--lite` → 跳过独立审;安全关键任务不得用 `--lite` 静默跳审,除非用户**二次确认**并记账:计划模式记入台账「风险接受」,**自由模式记入 report + 回执**。

### 5. 裁决与修复
把发现呈现给用户,逐条裁决(现在修 / 归后续任务并记依赖 / 记录)。
- **安全关键任务**的 Critical/Important(裁决为「现修」时):**一律退回 codex writer 修 + 重新自测,controller 不直接改安全关键代码**;修完由 Claude subagent(按 `references/task-reviewer.md`)复审通过才 commit——writer=codex、reviewer=Claude 始终成立,跨引擎不破。理由:Claude 直改安全码后只能再交 Claude 复审(同引擎),失去引擎分离,故安全码写权保持在 codex。
- **非安全关键任务**:controller 小改可直接改,回第 3 步核实即可,无需跨引擎复审。
修完 → 回第 3 步核实。

### 6. 提交与记账
codex 自测通过(安全关键任务另需审查通过)后:
1. `git add <本任务文件>`(**仅限本任务文件,路径限定,绝不 `git add -A`**)。
2. commit 前机器校验:`git diff --cached --name-status`(确认只暂存了本任务文件、无越界)+ `git diff --cached --check`(冲突标记/坏空白)。
3. commit(项目 commit 规范,含 `Co-Authored-By`)。sidecar 已 exclude,**不进本次 commit**、不产生第二个 bookkeeping commit。
4. commit **完成后**再把 commit hash 写入台账、标 `[x]`(附真实测试摘要、审查结论);遗留项/跨任务依赖记入待跟踪区。台账为 exclude 状态,写它不弄脏工作区、无自引用悖论。

## 尾:软交接
一轮跑完**不内联跑重量级审查**,只打一行提示:

> 本轮涉及 N 个安全关键任务。建议收尾另做一次独立的上线闸门审查(安全 / 跨引擎总审),作为独立关切由用户显式发起。

理由:与运行中逐任务的安全关键审重复;上线闸门是独立关切,应由用户在收尾时显式发起。

## 安全关键判定清单
- **原有**:鉴权/认证/授权、限流、凭证/密钥、回调验签、SQL、加解密、支付/资金。
- **新增**:多租户隔离、文件上传/路径遍历、SSRF、XSS/CSRF/CORS、反序列化、PII/隐私数据/日志泄密、幂等性/重放攻击、并发竞态、外部 webhook/第三方回调。

## flags 汇总
| flag | 作用 |
|---|---|
| `--plan <path>` | 显式指定计划文件 |
| `--branch <name>` | 主干时授权创建/切换到该分支(不存在则 `-c` 新建、存在则切);dirty/detached/托管 worktree 只报告不切 |
| `--secure` | 强制按安全关键处理(Claude 审) |
| `--lite` | 轻量,跳独立审;安全关键需二次确认 + 台账记账 |

## 成批推进

**连续推进整个计划**（多任务、遇 checkpoint 停车）见姊妹 skill **codex-batch**——它编排本 Skill 的单任务流程,复用同一 sidecar 台账。
