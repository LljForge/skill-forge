# codex-task · 候选优化清单

> 建账时间：2026-07-25。两轮评估攒下的待改项。
> **落地状态（2026-07-25）**：A（派发换 codex exec）· B（验收中间档）· D 的替代（A 直接消除 F1–F4 的病灶）· codex-batch 同步 —— **均已落地**，见 [CHANGELOG.md](CHANGELOG.md)。C **已关闭**：§2.4 删除已做，搬迁不做；净行数 179 → 184（见 §C）。
> 改动前先读本文「调查证据」一节，别重新考古。
> **处置门槛（入口/出口）、归因阶梯、审计纪律的权威在 [MAINTAINING.md](MAINTAINING.md)「实跑打磨协议」，本文件不复述。** 下面「二、候选改动清单」是 2026-07-25 那轮**一次性评估**的历史记录（已全部落地或关闭）；此后**由实跑攒出来的**搁置项一律登记在「四、活跃候选」（已确认缺陷）或「五、待验假设」（还没有证据的怀疑）。

## 一、调查证据（2026-07-25 实地解剖插件，改动依据）

### 1. runtime 层其实很稳，不稳的是返程信道

翻遍 `~/.claude/plugins/data/codex-openai-codex/state/*/jobs/`（9 个项目、18 个 task job）：

- **17 completed（全部带完整 rawOutput 落盘）+ 1 failed + 0 滞留 running**。
- 唯一失败是秒败（400：`gpt-5.6-sol` 需更新 CLI），状态记账正确，不是挂死。
- task 时长分布：0.5m–12.4m，中位 ≈ 3m。

结论：**codex 侧几乎从不丢结果；「卡住」的体感主要是主线盲等**——终态早已落盘，Claude 拿不到。

### 2. 通知丢失是结构性缺口，不是偶发故障（插件 v1.0.5 源码确认）

派发链路：Agent → `codex:codex-rescue`（sonnet 薄壳，只许一次 Bash）→ `codex-companion.mjs task` → app-server broker → codex。

- **companion `--background` 模式**：spawn detached task-worker 后立即返回 "started in the background as <jobId>"，终态只写 job JSON。**链路上没有任何组件会通知主线——收不到 DONE 是设计如此，100% 必然**。
- **前台模式**：rescue 壳的单次 Bash 调用默认超时 120s，而 task 中位 3 分钟 → 大概率超时;壳的 agent 规则明写「Bash 失败就**返回空**」→ Agent 空返回。`codex-cli-runtime` skill 无任何超时指引，sonnet 是否传长 timeout 全凭运气——**这就是"时好时坏"的来源**。
- **两层开关错位**：Agent 的 `run_in_background` 与 companion 的 `--background` 是独立两层;rescue 壳按用户措辞自行决定是否加 `--background`，controller 的 prompt 若不显式写，则前后台不受控。
- **task 无硬超时**：companion/broker 对 task 没有墙钟上限（`status --wait` 的 240s 默认值是查询侧的）。codex 若真挂在一条命令上（如 mvn 拉私服），无机制打断。

### 3. 未提交修复（§2.4 对账等）复查结论

方向正确——承认通知会丢、以 job JSON 为单一真相源。但有四个缺陷：

| # | 缺陷 | 说明 |
|---|---|---|
| F1 | `status --wait --timeout-ms 600000` 自身又是一次长阻塞 Bash | controller 的 Bash 上限 600s，>10m 任务会再次超时空返回，回到原问题。应短查询多轮，不该一次挂 10 分钟 |
| F2 | 「认 `.sessionId==当前会话`」是空引用 | job JSON 里的 sessionId 是 rescue 子代理会话的，controller 也没有获取自己 sessionId 的途径。更稳的匹配键：`kind=="task"` + `workspaceRoot` + `createdAt` 最新 |
| F3 | 前后台分流只写了 Agent 层开关 | 没要求 prompt 里显式传 `--background` 给 rescue 壳（见证据 2 的两层错位） |
| F4 | 自测止损全靠 prompt 遵从 | 「最多 2 次、降级、BLOCKED」防得住"codex 决定重试"，防不住"单条命令挂死"。缺 controller 侧墙钟兜底（超限走 companion `cancel`） |

## 二、候选改动清单

### A. 派发层换直连 `codex exec`（最高优先，先 spike 验证）

用 controller 自己的**后台 Bash** 直接跑 `codex exec`（CLI 0.144.6 已装，login 共享 `~/.codex`）：

```bash
# 墙钟用 perl（macOS 无 timeout/gtimeout,见 S0 实测）:
perl -e 'alarm shift @ARGV; exec @ARGV' 1800 \
  codex exec --sandbox workspace-write --cd <repo> \
  --add-dir <workspace 外的本地缓存/仓库路径> \
  -o <sidecar>/task-N-last-message.md - < <prompt 文件>
```

- **后台 Bash 是 harness 原生跟踪的：进程一退出自动唤醒 controller**——通知问题从机制上消失，§2.4 整节可废（换成一句"后台 Bash 退出即回，读 report 文件 + exit code"）。
- **墙钟兜底(F4)不能用 `timeout`**:macOS 默认无 `timeout`/`gtimeout`(GNU coreutils),codex exec 也无内置超时。用 `perl -e 'alarm...'`(macOS/Linux 系统自带,S0 已实测可行)或 bash 看门狗。这是跨平台硬约束,进 skill。
- report 照旧落 sidecar（skill 本来的设计）;`codex exec resume --last` 保住续跑能力。

**S0 spike 实测结果（2026-07-25,edoc-be 靶场）**:
- ✅ **唤醒机制成立**:后台 `codex exec` 进程退出 → controller **两次都被自动唤醒、零轮询**。方案 A 的核心前提当场证实,§2.4 整节确可废。
- ✅ **全链路可跑**:codex 读源码 → 写测试方法 → 进入 mvn 编译 → report 落 sidecar 绝对路径,收据完全符合 skill 收据框。
- ✅ **沙箱 workspace-write + `--add-dir` 本地仓库**:codex 跑到了 `testCompile` 阶段(能读写 workspace 外的本地仓库、能编译),没被沙箱在写入/编译上卡住。`--add-dir` 推导规则成立。
- ✅ **止损机制有效**:自测因 edoc **既有**编译错误(`UserBusinessServiceImplTest` 缺 `AccountLockedException`、`common-core` 报 `No tests were executed`)env-blocked;codex 正确 2 次止损、报 `Reason: env-blocked`、如实填收据、没空转、没 commit。
- 🔧 **修正 F4**:`timeout 1800` → `perl alarm`(见上)。**墙钟杀退出码实测为 `142`**(128+SIGALRM,信号终止),不是 `timeout` 惯例的 124——2026-07-25 复审用 `perl -e 'alarm...' 1 sleep 5` 实测勘误,skill 内三处已同步。
- ✅ **离线路径足够(2026-07-25 补验,master-data-be 靶场)**:换干净靶场(独立仓库、工作区干净、无活跃 codex task、父 POM `qfc-parent` 已预热)重跑,离线 `-o ... -DfailIfNoTests=false` **真正跑通目标测试**:`Tests run: 5, Failures: 0, BUILD SUCCESS`,codex 明确报「离线跑通、未联网」。工作区只有目标测试文件 +10 行、无越界、git 状态干净(无并发交织)。→ **本地仓库预热的前提下,离线优先规则成立,不必开沙箱网络**;开网只作缺件回退。spike 改动已用 Edit 精确撤回、靶场复原。
- ⚠️ **靶场教训**:实测中发现 edoc 被**另一个 ChatGPT 桌面版 Codex 会话**(独立 sandbox 进程、对 edoc 有 write)并发占用,导致其 git 工作树状态在诊断命令间变化(测试文件 grep 命中但 git diff 为空)。**印证 skill 里"跨会话并发不设防、派发前先看状态"的告诫;补验靶场必须选无其他 agent 在写的仓库。**
- 插件保留给交互式 rescue 场景（其 agent 描述本来就是干那个的），codex-task 不再穿三层转发。
- **skill 本体保持通用（用户 2026-07-25 明确要求）**：任何具体路径/JDK/私服细节**不得写进 SKILL.md**。进 skill 的是**通用推导规则**——派发前 controller 从 brief 的「自测指令(环境前置)」段（本来就抽自项目 CLAUDE.md/CI,机制不变）推导 `codex exec` 沙箱参数：
  - 构建工具的本地缓存/仓库在 workspace 外 → `--add-dir <该路径>`（路径从项目记录的 settings/配置里读,不猜默认值）;
  - 自测需拉远端依赖（私服/registry）→ `-c sandbox_workspace_write.network_access=true`;本地缓存齐全则优先离线跑,不开网;
  - 项目未记录环境 → 沿用现行「显式声明未知,codex 自探并在 report 报告所用命令与环境」。
- **spike 必验**（未验前不落地）：在用户本机 Java 项目上跑通 `codex exec` 全链路（实现+自测+report 落 sidecar）。本机 fixture（仅验证用,非 skill 内容）：JDK Zulu 1.8.0_492、mvn `apache-maven-3.6.3-default` + settingsnew.xml,localRepository=`.../apache-maven-3.6.3-default/repo`（workspace 外,已读 settings 确认）,镜像全是内网 HTTP 私服——正好同时覆盖「--add-dir 推导」和「开网/离线」两条规则。
- 若 spike 失败的回退位：保留 rescue 派发但按 F1–F4 修 §2.4。

### B. 验收加中间档（补「查偏离」缺口）

现状非关键任务只核收据 + `git diff --check`，**没有人对照 brief 通读 diff**，越界靠 codex 自报。加廉价中间档：controller 亲自扫一遍 `git diff` 对照 brief 查偏离（不派 subagent、不重跑构建）;深审仍只给安全关键。对齐用户理想分工「Claude 最后验收：看差异、跑测试、查偏离」。

### C. 瘦身：搬非删 —— 【已关闭 2026-07-25】

原计划：约 50 行平台补丁,A 落地后大半直接删、残余搬 `references/reliability.md` 压到 ~90 行。

**结论：删除部分已做（§2.4 毛减约 45 行）；搬迁部分不做（用户 2026-07-25 裁决收口）。** 勘误（2026-07-25 复审 `wc -l` 实测）：A/B 新增填回了删量,**净 179 → 184 行（+5）**,初稿误记「179→134」——本项实际是「删旧添新、净持平」,不是净瘦身。关闭理由不依赖行数：§2.5 表/崩溃恢复表被 codex-batch 引用、load-bearing,搬进 references 只增 indirection、破坏自包含阅读流,收益边际;184 行对双模+安全审+台账的 skill 仍属可接受体量。不再作为待办。

### D. 若不换派发层，按 F1–F4 修 §2.4

见「调查证据」表。F2（sessionId 空引用）和 F3（两层开关错位）是执行时必卡壳的，优先。

## 三、设计裁决记录

- **协作模型不改**：Claude 头（brief/边界/验收标准）+ codex 全包实现自测 + Claude 尾（验收/commit/记账），与用户理想一致;「重」不来自教 codex 开发（那部分几乎为零，风格全指向 AGENTS.md），来自平台补丁。
- **写权分离不破**：安全关键代码写权留 codex、Claude 只审，跨引擎审查（writer≠reviewer）是本 skill 的核心价值，换派发层不动它。

## 四、活跃候选（由实跑攒出、经归因阶梯确认为 skill 缺陷、暂且搁置）

> 只收**过完 [MAINTAINING.md](MAINTAINING.md) §2.6 五层归因阶梯、落到第 4 层**的条目。靶场污染 / harness / codex 引擎抖动 / 任务环境特例**一律不入**。
> 采纳出列后从本节**删主体、移入 [CHANGELOG.md](CHANGELOG.md)**；关闭的**标「已关闭」+ 理由、留痕不删**。
> 每次打磨会话**过一遍本节全表、每条给一句话裁决，禁零裁决**；「留待」须附实质（还差什么样本 / 触发条件是否仍有效）；连续 3 次「留待」的第 4 次起标「**需实质复核**」。

<!-- 条目模板（复制后填写）：
### N. <标题>（来源：<date> 实跑 · <仓库·生态> · <路径单元号> 发现）
**归因**：已排除 0 靶场污染 / 1 harness / 2 引擎（遵从率 <n/3>）/ 3 环境特例（反向检查：仓库<有/无>记录）→ 落第 4 层
**问题事实**：<skill 指令本身的什么缺陷，带机器证据：exit code / report 行 / diff 片段>
**候选修法**（未定）：A. … B. … C. …  ← 逐条标**强制点**落 prompt 侧还是 controller 侧（§1.3）
**搁置原因**：<为何不当场改>
**升级触发**：<够什么就出列——≥2 个不同仓库·不同生态且根因同源 / 遵从率 3/3 / 落点定>
**关闭触发**：<缺什么 / 被什么证伪 → 关闭或降级休眠>
-->

**当前：暂无活跃候选。**

原因不是「skill 没缺陷」，而是**还没跑过一次带监督的实跑轮**——见 [COVERAGE.md](COVERAGE.md) 的诚实基线：2026-07-25 大改后，头（brief 抽取）尾（偏离档 / 安全审 / commit 记账）全部零验证。空的活跃清单在这里是**覆盖盲区的症状，不是健康信号**。第一轮实跑的设计见 COVERAGE 进度小结。

## 五、待验假设（看出「这个设定没有依据」，但还没过归因阶梯）

> 与「四、活跃候选」的分界：**活跃候选是已确认的缺陷**（过完五层归因阶梯、落到第 4 层）；**待验假设是还没有证据的怀疑**——某个默认值是拍的、某条护栏从没 arise 过、某个形态从没跑过。
> 设这一节是因为原结构漏了这个位置：不够格叫缺陷，又不该丢掉。**每条必须写清「证据来源是哪个路径单元」**，否则它就永远是个感想。
> 每次打磨会话同样过一遍本节，禁零裁决。证实 → 转「四、活跃候选」；证伪 → 标「已关闭」+ 理由，留痕不删。

### 1. 连打 `/codex-task next` 没有任何上下文预算兜底

**怀疑**：codex-batch 把「主线上下文预算」写成**铁律级**护栏（`--max` 默认 3，到顶软停，理由是「批量会累积主线上下文，保护主线质量」）。而 codex-task 单跑连打 `next` —— **恰恰是当前的主力用法** —— 一条兜底都没有。同一个风险，一边按铁律防，一边完全不设防。

**两个未答问题**：

- (a) 连打到第几个任务，主线验收质量开始劣化？还是根本不劣化（那 codex-batch 的 `--max` 才是多余的）？
- (b) `3` 这个默认值从哪来？翻遍 [CHANGELOG.md](CHANGELOG.md) 与本文件的调查证据，**没有任何实测支撑**——它是个魔数。

**证据来源**：`COVERAGE.md` 的 `N5`（轮内验收衰减 · 首尾对照）与 `N6`（压力在第几个任务显现）。第一轮 ≥5 任务的实跑跑完就有初判。

**为什么现在不改 skill**：按 [MAINTAINING.md](MAINTAINING.md) §2.7，改 skill 要先过五层归因阶梯落到第 4 层，而这条**连第 0 层观察都还没有**。无实跑证据不改 skill——这条规矩不能因为「道理上很像有问题」就破。

**升级触发**：一轮 ≥5 任务的首尾对照显示任一计量项劣化 → 转活跃候选，候选修法至少含「controller 侧机械计数软停（强制点落 controller，§1.3）」与「prompt 侧提醒（强制点落 prompt）」两条对照。
**关闭触发**：连续 2 轮轮长 ≥5 且首尾对照无劣化 → 关闭本条，并**反向记一笔**：codex-batch 的 `--max 3` 需要重新论证。
