# codex-task · 变更史

## 2026-07-25 · 派发层换 codex exec，根治「卡住」+ 验收补偏离档

**背景**：用户实际使用中反复「卡住」——codex 卡在自测、或 codex 跑完 Claude 收不到通知。两轮调查（见 [BACKLOG.md](BACKLOG.md) 调查证据）定位根因：**codex runtime 侧几乎从不丢结果（18 个历史 job：17 completed 全落盘、1 秒败、0 滞留），卡的是返程信道**——旧派发链 `Agent→codex:codex-rescue(sonnet 壳)→codex-companion→broker` 每层都能丢通知，且是结构性缺口（后台模式无通知环节、前台模式壳超时返空），不是偶发。

**改动（skills/codex-task/SKILL.md，179 → 184 行；HEAD 基线 157，179 为含改造前未提交修复的工作区基线）**：

- **A · 派发层换直连 `codex exec`**：步骤 2 从「Agent 子代理 + 前后台分流」改为 **controller 后台 Bash 直接跑 `codex exec`**。后台 Bash 是 harness 原生跟踪的——进程一退出自动唤醒 controller，通知丢失从机制上消失。
  - **删除整节 §2.4「派发后等待与对账」**（companion 脚本对账 + job JSON 兜底，约 24 行）——机制不再需要，唤醒即读 report + 退出码。
  - **§2.5 终态表**：删「Agent 空返回/超时」两行，改为进程退出码语义（`0` 正常 / `142` perl 墙钟杀疑挂死 / 非 0 异常）。墙钟杀退出码**实测为 `142`**（128+SIGALRM，`perl -e 'alarm...; exec...'` 下信号终止），不是 GNU `timeout` 惯例的 124——初稿误写 124，2026-07-25 复审实测勘误。
  - **墙钟兜底（F4）用 `perl -e 'alarm...'`**，不用 `timeout`——spike 实测 macOS 无 `timeout`/`gtimeout`，codex exec 也无内置超时。
  - **沙箱写权推导**写成工具无关规则（`--add-dir` workspace 外缓存 / 按需开 `network_access` / 本地缓存齐全优先离线），不写死任何路径。
  - prompt 交付：Agent prompt → sidecar `task-<N>-prompt.txt` 走 stdin；自由模式 report 走 `-o` last-msg 文件。
  - 步骤 0 并发约束固化 spike 教训：workspace 不能有其他 agent（含桌面版 Codex/ChatGPT 常驻 sandbox）在写，否则工作树在眼皮下变动、git 对账全乱。
- **B · 验收加中间档**：步骤 3 新增「controller 亲自对照 brief 通读 `git diff` 查偏离」，每个任务都做（含非安全关键），补上旧流程「没人对照 brief 看差异、越界只靠 codex 自报」的缺口。对齐用户理想分工「Claude 尾验收：看差异、跑测试、查偏离」。
- **C · 瘦身（实际净持平，非净减）**：§2.4 删除毛减约 45 行，但 A/B 新增（沙箱推导、偏离档、并发约束、双模同步）填回，**净 179 → 184 行（+5）**——初稿误记「179→134」，2026-07-25 复审 `wc -l` 勘误。把 §2.5 表/崩溃恢复表搬 `references/reliability.md` **不做（用户裁决关闭）**——这些表被 codex-batch 引用、load-bearing，搬走增加 indirection、破坏自包含阅读流；184 行对双模+安全审+台账的 skill 仍属可接受体量。
- **codex-batch 同步**：第 51 行对账指引从「§2.4 companion 对账防误停」改为「进程退出即唤醒、无空返回误停；退出码 142 是 partial 不硬停」。
- **通用性 + 「不教已知」二轮复审修正（2026-07-25）**：台账示例换中性占位（原示例携带真实业务域产物名——计划文件名/任务标题/测试类名，业务域细节与本机环境细节同律，不得出厂）；自测止损示例枚举改工具无关措辞（运行时版本/依赖源/本地缓存）；并发检查命令与产品名降格为平台举例（规则通用，`ps aux | grep 'codex sandbox'` 仅 macOS 形态）；sidecar exclude 处压掉 git worktree 机理小课堂（保留指令与"勿手拼路径"禁令）。「不教已知」层核查通过：风格约束全指向 AGENTS.md，skill 所教均为会话协议/实测踩坑，无对模型已知内容的复述。

**spike 证据**：edoc-be（撞既有编译错误 → 验证止损机制 + 唤醒）+ master-data-be（离线 `Tests run: 5, BUILD SUCCESS` → 验证离线路径足够）。三次后台派发全部零轮询自动唤醒。详见 [BACKLOG.md](BACKLOG.md)「S0 spike 实测结果」。

**未破的核心**：三条铁律（writer≠reviewer 跨引擎、trust-nobody 收据、human checkpoint）、安全关键跨引擎审查（步骤 4）、双模、sidecar 台账、写权分离——全部不动。

**断言通过**：无 `meta/` 引用、无本机路径、无旧插件残留（`codex-companion`/`codex:codex-rescue`/`plugins/*`）。
