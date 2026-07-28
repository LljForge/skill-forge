# 确定性运行时

只在需要统一规格、可复算脚本、单次执行声明、结构化报告、中断恢复或证据附件时读取本文件。探索性只读测试不必使用此运行时。

## 目录

- [入口与环境](#入口与环境)
- [规格与动作](#规格与动作)
- [准备与批准](#准备与批准)
- [执行](#执行)
- [中断、附件与对账](#中断附件与对账)
- [报告与有界收尾](#报告与有界收尾)

## 入口与环境

将 `SKILL.md` 所在绝对目录记为 `<Skill 目录>`。所有命令通过：

```bash
node <Skill 目录>/scripts/session.js <command>
```

入口在读取规格或写入产物前检查 Node.js。当前版本不是 22/24 时，先验证 `MINIPROGRAM_TEST_NODE`，再从 NVM、asdf、mise、Volta、Homebrew 或 Windows NVM 的标准位置确定性选择受支持版本并单次重新执行。候选必须经过版本探测，不经过 Shell；重新启动同一条命令不是业务重试。

微信开发者工具 CLI 按 `--cli-path`、`WECHAT_DEVTOOLS_CLI`、macOS 或 Windows 标准位置选择，只接受存在的绝对文件路径。不扫描项目、PATH 或磁盘；找不到时请用户提供路径。

真实执行前检查依赖：

```bash
node <Skill 目录>/scripts/session.js deps-status
```

只读取 `<Skill 目录>/node_modules/miniprogram-automator`。状态为 `install-required` 时，展示精确版本、网络和写入范围，取得批准后执行：

```bash
node <Skill 目录>/scripts/session.js install-deps --approve-dependency-install
```

安装固定使用 `npm ci --omit=dev --ignore-scripts`，只写 Skill 自身 `node_modules` 与当前用户 npm 缓存/日志。不得静默安装，不得在被测项目安装依赖；强制本机缓存可追加 `--offline`。

## 规格与动作

从 `assets/test-spec.example.json`、`assets/test-spec.stateful.example.json` 或 `assets/test-spec.unattended.example.json` 选择最接近的结构版本 1 规格，在临时目录填充。`id` 与 `run-id` 只用 1–64 位字母、数字、点、下划线或连字符，并以字母或数字开头；不得把用户输入直接拼成路径。

规格记录输入来源、身份、前置条件、步骤、预期、状态变化、证据层级、源码证据、补充检查和开放问题。会改变执行路径的开放问题未清零时只能准备草案，不能运行。运行时值只从 `testData` 对应环境变量读取，持久化内容只记录数据键。`prepare` 在写文件前拒绝疑似完整银行卡、验证码或凭据字面量并返回 `PERSISTENT_SENSITIVE_LITERAL`；错误不回显命中的值。

动作词汇是确定性运行时的兼容接口，不限制 Agent 在其他只读工具中的做法：

- 简单交互优先 `tap`、`fill`、`expectVisible`、`expectText`、`screenshot`。
- 按运行时数据在动态列表中唯一选择时用 `tapByRuntimeData`，声明 1–4 层 `selectorPath`、`dataKey` 与 `exact` 或 `suffix`。
- 普通动作无法唯一触达自定义组件内部原生节点时，用 `tapBySelectorPath`、`fillBySelectorPath` 或 `commitBySelectorPath`。每层必须唯一；嵌套输入声明 `dataKey`，嵌套提交声明 `commitId`。
- 目标要求特定 Toast、Modal、warning 或 exception 时，用 `expectDiagnostic` 明确断言 `kind` 与非敏感 `messageIncludes`。
- 原生相册、相机等入口不可稳定自动化，但目标表单已存在于当前页面时，有状态规格可用 `arrangePageData` 通过 `Page.setData` 打开现有 UI。它只能准备非敏感页面内存状态，不能注入身份、Token、银行卡、业务主键或预期结果，也不能调用业务方法或读写 Storage。

所有选择器路径基于开发者工具可查询的编译后运行时树。组件内部节点从自定义组件继续查询；页面传入的 slot 内容仍从声明它的页面祖先查询。不得把源码中的 `slot` 或 `custom-class` 属性直接当作运行时属性选择器，先用只读探针确认查询树、最终 `tagName` 与唯一性。带连字符的裸自定义组件标签按选择器查询；属性选择器可能直接命中组件内部原生节点。需要限定来源时使用稳定页面容器与编译后复合选择器，不依赖字段序号等脆弱位置关系。

微信编译树的父子节点可能重复暴露同一可见文案。业务项来自用户数据或运行时值且页面存在多个候选时，不使用全页面文本 `tap`；用稳定选择器限定候选集合，再用 `tapByRuntimeData` 精确或尾号唯一匹配。正式动作前可用只读探针确认候选集合、文本所在层级与唯一性。

零匹配只做有界读取并报告失败层级；多匹配在动作前失败。所有 automator 选择器查询和文本读取由 Adapter 施加有界超时；底层 RPC 不返回时以 `AUTOMATION_READ_TIMEOUT` 确定失败，不能把超时当作零匹配。

所有成功的 `tap`、`tapByRuntimeData`、`tapBySelectorPath`、`commit` 和 `commitBySelectorPath` 在返回前统一等待页面稳定，默认等待 `800ms`。真实只读探针证明默认值不足时，`run` 可追加 `--route-settle-ms <0-10000>` 调整本轮等待，并在报告中记录实际值。这只增加点击后的等待，不重复查询动作目标，也不重放点击或提交。不改变已准备执行脚本的等待调参不需要重新取得业务批准；数据、步骤、提交点或脚本摘要变化仍必须重新准备和批准。

交互引发页面切换时，后续读取仍会在断言总期限内放弃无响应的过渡页并重新取得当前页。该兜底只重试 `currentPage`、选择器和文本读取，不重放路由、点击、输入或提交。若最新的稳定读取确认目标缺失，返回对应的断言或未找到错误；若读取持续挂起，最终仍以 `AUTOMATION_READ_TIMEOUT` 失败。提交前的该错误表示自动化执行失败和业务尚未验证，不表示业务失败或平台不支持。

## 准备与批准

```bash
node <Skill 目录>/scripts/session.js prepare \
  --spec <临时规格JSON> \
  --output <小程序目录>/test-e2e-miniprogram \
  --run-id <本地时间ID>
```

保存返回的 `plan.contractDigest` 和 `casePath`。脚本位于 `cases/<run-id>/<case-id>.js`；不要猜测旧路径。`run-id` 必须唯一，已有产物不可覆盖。

运行前展示测试范围、身份、步骤、数据键、状态变化、截图、证据层级和清理政策。只读计划由用户要求执行时不重复确认；状态变化计划遵循 `stateful-safety.md`，批准摘要必须与准备摘要和实际脚本摘要一致。

## 执行

```bash
node <Skill 目录>/scripts/session.js run \
  --case <prepare 返回的用例脚本> \
  --report-dir <本轮报告目录> \
  --adapter devtools \
  --contract-digest <plan.contractDigest> \
  --service-port-confirmed \
  --approve-startup-effects
```

页面切换速度与默认等待不匹配时，可在不改写用例脚本的前提下追加 `--route-settle-ms <0-10000>`。

真实 Adapter 需要监听本地回环端口。调用命令工具时直接申请对应受控权限，不先在必然无套接字权限的沙箱执行再把第二次当重试。`AUTOMATION_PORT_PERMISSION_DENIED` 后停止。

有状态执行追加：

```text
--approve-state-change --approve-plan-digest <用户批准摘要>
```

无人值守执行还追加 `--approve-unattended`，并满足专用身份、专用数据和外部独占租约要求。

运行时在 Adapter 启动前原子创建 `execution-claim.json`，在动作前建立摘要链 `execution-journal.jsonl`。普通动作持久化 `action-starting` 与 `action-completed`，只含正整数 `actionIndex` 和白名单 `action`，不得记录选择器、业务文本或运行时值。提交在调用 Adapter 前先写 `commit-dispatching`。同一报告目录只能取得一次 claim；`RUN_ALREADY_CLAIMED` 后不得删除 claim 或 journal 再执行。

只读用例中的独立断言失败可在同一已打开会话继续收集安全证据，不重复导航、点击、输入、请求或提交；导航、交互和基础设施错误立即停止。有状态用例在首个失败断言停止。

截图不可覆盖，重复目标返回 `SCREENSHOT_ALREADY_EXISTS`。截图失败不能掩盖业务结果，也不能提升证据层级。

## 中断、附件与对账

`run` 意外退出且无 `result.json` 时不得再调用 `run`：

```bash
node <Skill 目录>/scripts/session.js finalize-interrupted \
  --report-dir <本轮报告目录>
```

该命令不启动 Adapter、不恢复会话、不重放动作；它校验 claim、journal 摘要链和暂存结果。已出现 `commit-dispatching` 的提交按 `unknown`，后续提交按 `not-attempted`。

确定结果后来取得独立脱敏证据时：

```bash
node <Skill 目录>/scripts/session.js attach-evidence \
  --result <原报告目录>/result.json \
  --evidence <临时脱敏证据JSON>
```

未知有状态提交不得用附件改写结论，应取得逐提交只读证据后：

```bash
node <Skill 目录>/scripts/session.js reconcile \
  --result <原报告目录>/result.json \
  --evidence <临时脱敏对账证据JSON>
```

两个入口都只校验结构化证据和文件 SHA-256，不执行 SQL、Shell、后台接口或外部调用；原结果和附件均不可覆盖。

## 报告与有界收尾

默认产物：

```text
test-e2e-miniprogram/
├── cases/<run-id>/<case-id>.js
└── reports/<run-id>/
    ├── plan.md
    ├── execution-claim.json
    ├── execution-journal.jsonl
    ├── report.md
    ├── report.html
    ├── result.json
    └── screenshots/
```

证据附件额外生成 `attestation.{json,md,html}`；未知提交对账生成 `reconciliation.{json,md,html}`。

每次命令退出后立即进入有界收尾，只读取命令返回路径和本轮目标产物，不遍历项目、历史报告或无关代码：

- `prepare`：汇报范围、身份、状态变化、证据层级、输出目录和批准需求。
- `run`：汇报 `executionStatus`、`businessOutcome`、UI 尝试次数、逐提交效果、证据层级和产物；不自动重试。
- `finalize-interrupted`：汇报是否恢复完整暂存结果、逐提交状态、journal 边界和终结产物。
- `attach-evidence`：核对原结果摘要、附件结论和三个附件路径。
- `reconcile`：核对原结果摘要、逐提交效果、对账后业务结果和三个附件路径。
- 非零退出：只核对明确目标文件，汇报错误码、是否写入、已知状态和安全下一步。

最终回复只保留结论、证据边界、产物和必要后续。
