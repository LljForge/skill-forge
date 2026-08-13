# miniprogram-test 变更记录

## 2026-08-06 · 0.18.3 启动竞态与轻量证据边界

- 修正显式 `--cli-path` 的内部来源值，使 CLI 解析结果可直接交给只接受 `explicit` 的开发者工具 Adapter；参数优先级和对外接口不变。
- Adapter 只在收到精确的 `Port <数字> is in use, please specify another port` 错误时，从下一端口重新探测并重试一次；其他启动错误、冷启动握手恢复和第二次端口冲突继续原样失败。
- 证据附件新增 `read-only-backend` 方法，用于表示数据库、缓存、服务日志或 Token 检查等组合形成的脱敏后台只读证据；规格版本、证据层级和旧方法保持兼容。
- 有状态安全参考明确刷脸等用户原生步骤的边界：当前确定性用例在人工步骤前收尾，用户完成后以新 `run-id` 做独立只读后态验证，不续写原报告或把用户操作记作 Agent 提交。
- TDD 针对性回归先得到 55/61、6 个预期失败，最小实现后为 61/61；Node.js 22.23.1、24.12.0 和无依赖隔离副本全量均为 164/164。Skill 结构、锁文件离线安装、0 漏洞、源/隔离一致性及非依赖目录零符号链接通过。
- 使用已验证的隔离副本完成真实无状态 DevTools 前向：显式 CLI 来源为 `explicit`，当前环境 9420 竞态后仅一次切换到 9421；页面跳转前后两个 Toast 均捕获，0 业务写入、0 截图。当前不修改 Toast hook，历史漏采保留为未复现现象。
- 核心 `SKILL.md`、动作集合、规格/结果结构、依赖集合和 `miniprogram-automator 0.12.1` 均未改变；包版本升级到 `0.18.3`。个人安装副本未同步，不作为本版本验证对象。

## 2026-07-28 · 0.18.2 限定候选集合与有状态证据优先级

- 完成一个与签约无关、未泄露路径或选择器的真实陌生有状态前向：从自然语言贷款线索目标生成测试方案、可读脚本和报告。首次执行因全页面业务文本在编译树父子节点中多匹配而在提交前安全失败；修正规格改用限定产品标题集合的 `tapByRuntimeData` 后，最终提交只点击一次。
- 修正后的原始执行因未捕获瞬时成功 Toast 保守归类为 `unknown`，没有重放提交；独立只读对账确认当前身份目标记录从零条增至一条、状态符合预期，并生成不可覆盖 `reconciliation`，业务结论为 `verified`。业务项目测试产物保持未提交。
- 确定性参考新增微信编译树规则：父子节点可能重复暴露同一文案；业务项来自用户或运行时数据且存在多个候选时，不使用全页面文本 `tap`，改用稳定选择器限定候选集合并以 `tapByRuntimeData` 唯一匹配。
- 有状态安全参考明确证据优先级：当前身份可见新增记录或状态变化等认证业务后态优先于 Toast/Modal；瞬时诊断只在目标合约或没有更强后态时作为硬断言。诊断漏采且必要后态未确认时保持 `unknown` 并只读对账。
- 有状态规格示例的最终提交后断言从 Toast 改为直接业务结果元素；中间验证码提交仍可在没有更强可读后态时使用严格诊断断言。`expectDiagnostic` 语义和 Adapter 捕获实现均未放宽。
- 先新增两项契约红灯，再以最小参考与示例修改转绿。Node.js 22.23.1、24.12.0 和无依赖隔离副本均为 160/160；Node 24 隔离副本离线安装依赖 `ready`、审计 0 漏洞，结构校验、源/安装一致性和非依赖目录零符号链接通过。
- 核心 `SKILL.md`、运行时代码、CLI、动作集合、规格/结果结构、依赖及 `miniprogram-automator 0.12.1` 均未改变；包版本升级到 `0.18.2`。本次优化没有再次执行业务提交，真实 Toast/Modal 漏采原因保留为独立 P1。

## 2026-07-24 · 0.18.1 可调页面稳定等待与准备期敏感值门禁

- `run` 新增可选 `--route-settle-ms <0-10000>`；默认仍为 `800ms`，只改变五类成功点击动作返回前的等待，不重新定位、不重放点击或提交。实际值写入执行声明、结果和报告。
- `prepare` 在写入方案、脚本或报告目录前扫描持久化规格，疑似完整银行卡、验证码或凭据字面量以 `PERSISTENT_SENSITIVE_LITERAL` 失败关闭，错误只报告字段位置、不回显命中值。
- 安全协议明确：只读探针、环境授权和不改变已准备脚本的有界等待调参无需重复业务批准；测试数据、选择逻辑、动作顺序、提交点、摘要或副作用变化仍必须重新准备并批准。
- 自动化读取在提交前失败继续表示执行失败和业务 `not-verified`，不外推为业务失败或平台不支持；规格/结果结构、动作集合、依赖集合和 `miniprogram-automator 0.12.1` 不变。
- Node.js 22.23.1 与 24.12.0 全量均为 158/158；结构、语法、零符号链接和 Skill 校验通过。Node 24 隔离副本离线安装后依赖 `ready`，除 `node_modules` 外与源一致；个人安装同步后与源一致且依赖 `ready`。
- 全新真实只读前向 `20260724-route-settle-readonly-0181` 从个人安装执行一次即 `passed / verified`：7 个动作与断言全部通过，0 commit、0 截图、无重试，执行声明、结果和报告均记录 `routeSettleMs: 2000`。业务项目只新增未提交测试产物。

## 2026-07-24 · 0.18.0 删减优先的核心契约

- 依据“默认 Agent 已具备通用能力”的定位重写核心 `SKILL.md`：删除需求补问、源码侦察、工具选择、失败诊断、测试优先级和工具枚举等通用教程，只保留固定交付、微信小程序专属约束、证据语义和状态变化安全边界。
- 核心文件由 87 行、7160 字节收敛为 74 行、4935 字节；缺少预置动作仍不等于 `unsupported`，但不再规定 Agent 应如何发现路径或处理普通失败。
- 明确业务项目可以落地本轮必要的测试方案、可读脚本、报告和证据，但不得提交这些产物；除非用户明确要求，不修改业务源码、依赖或配置，不建立持久化测试框架。
- `agents/openai.yaml` 的简介与默认提示改为固定交付目标，不再把“自主侦察”写成过程指令。Skill 更新审批规则保留在维护账，不再进入分发给测试 Agent 的核心文件。
- 维护契约先在 0.17.2 核心上取得 3 个预期红灯，再由删减后的 Skill 转为 6/6；新增负向断言，防止重新加入已删除的通用测试与调试教程。版本兼容断言扩展至 `0.18.x`。
- 运行时代码、CLI、动作集合、规格与结果结构、两份参考协议、依赖及 `miniprogram-automator 0.12.1` 均未改变，只将包版本升级到 `0.18.0`。
- Node.js 22.23.1 与 24.12.0 全量均为 154/154；无依赖隔离副本 154/154。Node 24 离线安装后依赖 `ready`、审计 0 漏洞，除 `node_modules` 外与源文件零差异；Skill 结构验证通过。
- 本次未运行微信开发者工具、未执行真实业务提交、未修改业务项目。0.18.0 是否更容易跑通陌生场景，留给后续不泄露解法的真实前向验证，不以契约测试代替。

## 2026-07-23 · 0.17.2 点击后稳定等待与诚实业务结论

- 新建 0.17.1 真实认证只读前向验证页面切换恢复。首个动态银行卡用例因当前列表持续为空而在点击前以 `RUNTIME_DATA_ELEMENT_NOT_FOUND` 结束，属于前置数据不成立；随后改用不依赖银行卡数据的“进入选择页 → 唯一返回控件 → 办理签约文本”路径，稳定复现返回点击后的 `AUTOMATION_READ_TIMEOUT`，证明仅在读取超时后重取页面不足以恢复已被过渡页读取污染的 automator 连接。
- 同路径最小真实探针确认：点击返回后立即读取会失败，点击后先等待 `800ms` 再读取则通过；稳定页面文本扫描只需约 `68ms`。根因是 `Element.tap()` 在 `navigateBack` 完成前返回，不是稳定页读取本身过慢，也不是签约个案不支持。
- 五类公开点击动作 `tap`、`tapByRuntimeData`、`tapBySelectorPath`、`commit` 与 `commitBySelectorPath` 成功后统一复用 `routeSettleMs`，默认等待 `800ms` 再返回。等待期间不重新定位、不重放点击或提交；点击异常的既有 `commitDispatched` 与未知结果边界不变，0.17.1 的有界读恢复继续作为兜底。
- 修正业务结论聚合：`automation`、`infrastructure` 和 `environment-permission` 失败报告 `businessOutcome: not-verified`，不再冒充业务失败；明确的断言失败仍为 `failed`，任一提交未知仍优先为 `unknown`，整体执行失败仍保持 `status / executionStatus: failed`。
- TDD 先取得五类点击过早返回、过渡页读取污染和普通自动化失败误报业务失败的红灯，再以最小实现转绿；诊断事件缺失与捕获能力缺失继续分别保持断言失败和基础设施未验证。
- Node.js 22.23.1 与 24.12.0 全量均为 154/154；无依赖隔离副本 154/154。Node 24 离线安装后依赖 `ready`，离线审计 0 漏洞；结构、源/隔离/个人安装一致性和非依赖目录零符号链接均通过。
- 全新真实认证只读前向 `navigation-back-readonly-20260723-03` 单次通过：7/7 普通动作 checkpoint 完整，结果 `passed / verified`，0 commit、0 截图、无重试；未选择银行卡或产品，未发送或填写验证码，未确认协议，未签约。
- 规格/结果结构、动作集合、依赖集合、`session.js` CLI 和核心指导式 `SKILL.md` 不变；包版本升级到 `0.17.2`，回滚点为 `5c15664`。真实双提交业务链仍未执行。

## 2026-07-23 · 0.17.1 页面切换有界读取恢复

- 将 run05 的最小诊断结论实现为通用 Adapter 能力：交互触发页面切换后，若过渡页的选择器读取或 `currentPage` 本身挂起，会在原断言总期限内放弃该次读取并重新取得当前页；没有签约、银行卡或验证码专用分支。
- 恢复范围严格限制为 `currentPage`、选择器和文本读取；路由、点击、输入、请求与提交均不重放。运行时数据选择和嵌套选择器路径的实际点击继续最多一次。
- 保留原失败语义：重新取得的稳定页面确认目标缺失时返回普通断言或未找到错误；读取持续挂起到期限时仍返回 `AUTOMATION_READ_TIMEOUT`，不会把超时误报为零匹配。
- TDD 先取得页面切换文本断言、嵌套选择器、运行时数据选择、`currentPage` 挂起和多层读取越过总期限后仍点击的五项红灯，再以最小实现转绿；另补稳定页面缺文案的分类回归。原始 run05 最小夹具由 2/3 转为 3/3。
- Node.js 24.12.0 全量 146/146；Node.js 22.23.1 首轮出现 1 项瞬时失败，随后顺序复核连续两轮 146/146。无依赖隔离副本 146/146，Node 24 离线安装后依赖 `ready` 且审计 0 漏洞。个人 Skill 已同步，结构校验、源/隔离/安装一致性和非依赖目录零符号链接均通过。
- 规格与结果结构、动作集合、依赖集合、`session.js` CLI 和核心指导式定位不变；包版本升级到 `0.17.1`。本次没有执行真实微信开发者工具前向或业务提交，没有准备 run06，历史 run05 保持原失败终态。

## 2026-07-23 · 0.17.0 指导优先的定位重构

- 将 Skill 明确定位为“指导与安全规范，而非封闭测试框架”：默认 Agent 已具备测试设计、代码阅读、调试、JavaScript 和 UI 自动化能力，只补充微信小程序特有事实、证据标准和安全边界。
- 陌生场景先自主侦察源码与运行时，再选取合适工具；不得仅因缺少预置动作、首次脚本失败或尚未完成侦察就判定不支持。结果明确区分 `businessOutcome`、`executionStatus` 与已证实的 `unsupported`。
- 自由度按风险分层：只读探索可自由组合工具和一次性实现，不强制 `session.js`；需要可复算证据时使用确定性运行时；状态变化才收紧为摘要绑定、单次执行、不可重试和未知结果只读对账。
- 核心 `SKILL.md` 收敛为决策原则、证据契约和硬安全边界；原有确定性 CLI、规格资产、动作语义与有界收尾协议移入 `references/deterministic-runtime.md`，状态变化批准、身份/数据/租约、claim/journal、未知结果和对账移入 `references/stateful-safety.md`。
- `agents/openai.yaml` 更新为“微信小程序测试指导”，默认提示明确要求 `$miniprogram-test` 自主侦察；维护侧新增行为自由度、渐进披露与参考文档契约测试，均先取得红灯再转绿。
- 三个未泄露预期答案的独立陌生只读前向通过：列表状态恢复场景自主提出状态指纹与请求时间线，Vant 弹层跨页场景自主组合通用 UI/路由/只读探针并检查自动保存边界，相机/授权场景区分开发者工具与真机证据、识别权限副作用并拒绝真实证件；三者均未把“无专用动作”误报为不支持。
- 运行时代码、规格/结果结构版本、动作集合、依赖集合和 `miniprogram-automator 0.12.1` 保持不变；包版本升级到 `0.17.0`。
- Node.js 22.23.1 与 24.12.0 全量均为 140/140；无依赖隔离副本 140/140，Node 24 离线安装后依赖 `ready` 且审计 0 漏洞。个人 Skill 已同步，结构校验、源/安装一致性和非依赖目录零符号链接均通过。
- run05 已按原批准摘要单次执行并安全闭合：选卡后页面切换期读取超时，两个提交均未尝试，无验证码或签约副作用。最小诊断将其定位为 `navigateBack` 与后续读取之间的时序竞争；本版本不按签约个案修复、不准备 run06，先验证 Skill 在陌生只读场景中的自主性。

## 2026-07-23 · 0.16.3 Automator 读取总超时与动作 Checkpoint

- 为所有 automator 选择器批量/单元素查询、选择器路径查询和元素文本读取增加 Adapter 自身 `timeoutMs` 边界；底层 RPC 永不返回时以 `AUTOMATION_READ_TIMEOUT / automation` 确定失败，不再把整轮执行无限挂起。
- 普通非提交动作在调用 Adapter 前后分别持久化 `action-starting` / `action-completed`；事件数据严格限制为正整数 `actionIndex` 与白名单 `action`，拒绝选择器、业务文本、运行时值或任意额外字段。
- 中断终结在最后事件为普通动作 checkpoint 时只恢复动作序号、动作类型与 started/completed 状态；`commit-dispatching`、提交 `unknown`、后续 `not-attempted` 和不重放边界保持不变。
- TDD 先取得 4 项正式红灯：查询挂起、文本读取挂起、正常运行无 checkpoint、中断终结无法恢复最后普通动作；最小实现后全部转绿，原始挂起夹具也从外部守卫超时转为 Adapter 自身确定拒绝。
- Node.js 24.12.0 全量 137/137；Node.js 22.23.1 并行首轮出现 1 项瞬时失败后，改为顺序复核并连续两轮 137/137。Skill 结构、零反向引用、零符号链接、隔离离线安装、源/隔离/个人安装一致性及 0 漏洞审计通过。
- 动作集合、规格与结果结构版本、依赖集合和 `miniprogram-automator 0.12.1` 不变；运行时版本升级到 `0.16.3`，个人 Skill 已同步且依赖 `ready`。
- 本机实体安装以全新 run-id 单次完成签约提交前认证只读前向：按运行时尾号选择唯一银行卡、确认唯一产品并完成协议弹窗路径，13/13 动作 checkpoint 完整，结果 `passed / verified`，0 commit、0 截图、无重试，journal 与产物无尾号或验证码明文。
- 当时已生成全新双提交方案 `signcard-double-submit-20260723-05`，摘要 `sha256:28e770ca05382c899e3d5e3eb6fa1fc3d88872b9954a5f447b32b153847f6764`；生成时只有方案和用例、没有 claim/journal。后续单次执行结果与定位见 0.17.0 条目。

## 2026-07-23 · 0.16.2 裸组件标签与真实编译树路径

- 修复 `tap` / `expectVisible` 的单目标判断：`van-dialog` 等带连字符的裸自定义组件标签按选择器查询；不带连字符的普通英文和中文继续按文本查询，原有 `. / # / [` 与复合选择器行为不变。
- 用不选择业务数据、不截图、不提交的真实探针确认：验证码 placeholder 直接命中原生 `input`，应成为输入路径终点；发送验证码按钮由 `.add-card-container → .van-field__button .van-button--small` 唯一命中原生 `button`；`slot`、`use-button-slot` 和 `custom-class` 源码属性均不能直接作为运行时属性选择器。
- Skill 新增可迁移规则：属性选择器可能直接命中组件内部原生节点，不得推断其仍是组件祖先；复杂路径先只读确认最终 `tagName` 与唯一性，需要限定来源时使用稳定页面容器内的编译后复合选择器，不使用字段序号。
- 维护侧嵌套交互回归改为模拟真实编译树：发送按钮和验证码输入都直接落在最终原生节点，协议确认继续穿透 `van-dialog → van-button → button`，最终签约使用 `.confirm-button`。
- TDD 先复现裸组件标签可见性失败，再以最小选择器识别修复转绿；Skill 指南契约随后先红后绿。Node.js 22.23.1 与 24.12.0 均为 134/134 通过。
- 运行时版本升级到 `0.16.2`；动作集合、规格与结果结构版本、提交 journal/unknown 边界、`miniprogram-automator 0.12.1` 和依赖集合均保持不变。
- Skill 结构、零反向引用、零符号链接、隔离离线安装、源/隔离副本一致性及依赖审计均通过，审计为 0 个已知漏洞；个人 Skill 已同步并确认依赖 `ready`。
- 本机实体安装用全新 run-id 单次完成 0 commit、0 截图的真实认证只读前向：签约弹窗、裸 `van-dialog` 可见性断言和 `van-dialog → van-button → button` 协议确认路径全部通过，结果为 `passed / verified`，无重试、无业务副作用。
- 已用修正后的发送按钮复合选择器和原生 input 终点生成全新双提交方案 `signcard-double-submit-20260723-04`，并在摘要绑定批准后只执行一次。运行进入银行卡选择页后超过 5 分钟无终态，journal 只到 `adapter-started` 且没有任何 `commit-dispatching`；终止挂起进程并执行不可覆盖中断终结后，两个提交均为 `not-attempted`、UI 点击 0 次，未发送验证码、未签约、0 张截图且未重试。
- 最小诊断夹具连续两次复现 `context.$$` 和 `element.text()` 永不返回时 Adapter 自身 `timeoutMs` 不生效；这解释了现场为何能越过既定超时无限挂起。运行时修复尚未开始，需先批准 0.16.3 的有界读取与脱敏普通动作 checkpoint 方案。

## 2026-07-23 · 0.16.1 编译树选择器与失败层级

- 首次真实双提交按摘要绑定只执行一次：银行卡与唯一产品选择通过，但发送验证码路径使用源码属性 `[slot="button"]`，在点击前以 `SELECTOR_PATH_ELEMENT_NOT_FOUND` 安全失败；两个提交均为 `not-attempted`、UI 点击 0 次，未发送验证码、未填写模拟值、未确认协议、未签约，且没有自动重试。
- 随后用不截图、不选择业务数据、不提交的真实只读探针检查微信开发者工具编译树：`slot` 与 `custom-class` 源码属性未保留为可查询属性；验证码字段可由唯一 placeholder 进入内部 `van-button → button`，最终签约按钮可由映射后的 `.confirm-button` 唯一定位，协议确认路径 `van-dialog → van-button → button` 也唯一。
- Skill 新增编译后运行时树规则：不得直接把源码中的 `slot` 或 `custom-class` 当作运行时属性选择器；复杂路径应先用无提交只读探针确认，`custom-class` 优先使用映射后的稳定 CSS 类。
- 选择器路径零匹配仍只做有界读取和动作前失败，但错误现在报告最后观察到的失败层级，不保存选择器文本或运行时敏感值；多匹配、提交 write-ahead、点击前 `not-dispatched` 和点击后 `unknown` 语义不变。
- 先取得错误层级和 Skill 契约两项预期红灯，再完成最小修复；Node.js 22.23.1 与 24.12.0 均为 133/133 通过。
- 本机实体安装完成同步后只执行一次 0 commit、0 截图的真实认证只读前向且未重试：协议入口与 `van-dialog → van-button → button` 嵌套动作成功，最终签约弹窗仍可见；但中间 `expectVisible("van-dialog")` 把裸组件标签当成文本查询，形成 1 个独立只读断言失败，整体结果为 `failed`。该结果证明目标嵌套路径可操作，但不记为完整只读前向通过。
- 修正路径的真实双提交运行 `signcard-double-submit-20260723-03` 获得摘要绑定批准后只执行一次且未重试：选卡和唯一产品确认通过，发送验证码路径的 placeholder 层命中，但其后的第 3 层 `van-button` 零匹配；journal 明确记录 `commit-not-dispatched`，第一提交与最终签约提交均为 `not-attempted`、UI 点击 0 次。未发送验证码、未填写模拟值、未确认协议、未签约，报告中无运行时尾号或验证码明文。
- 运行时版本升级到 `0.16.1`；规格和结果结构版本、已有动作、`miniprogram-automator 0.12.1` 及依赖集合保持不变。真实双提交尚未重跑，必须使用修正路径重新生成摘要并再次取得绑定批准。

## 2026-07-23 · 0.16.0 嵌套组件交互与提交

- 新增 `tapBySelectorPath`、`fillBySelectorPath` 和 `commitBySelectorPath`，使用摘要绑定的 1 到 4 层选择器路径逐层穿透原生节点与自定义组件；任一层零匹配时只做有界读取，多匹配在动作前立即失败。
- `fillBySelectorPath` 只从已声明 `testData` 取得运行时值并输入最终原生节点；真实值不进入生成脚本、方案、journal、JSON/Markdown/HTML 报告或错误。
- `commitBySelectorPath` 与原 `commit` 共用唯一 `commitId`、单次 UI 尝试、`commit-dispatching` write-ahead、点击前 `not-dispatched` 和点击后 `unknown` 语义；第一提交失败或未知时后续输入和提交不执行。
- 有状态示例改为嵌套验证码提交、Toast 成功断言、嵌套验证码输入、协议确认和嵌套最终提交；普通单层目标继续使用旧动作。
- 旧规格和既有动作保持兼容，规格与结果结构版本仍为 1；运行时版本升级到 `0.16.0`，`miniprogram-automator 0.12.1` 和依赖集合不变。
- 先取得 4 项预期红灯，再完成嵌套动作、摘要与报告绑定、敏感值不落盘、逐层唯一、提交前失败、提交后未知及后续动作停止回归；Node.js 22.23.1 与 24.12.0 均为 132/132 通过。
- Skill 结构校验通过；Node.js 24.12.0 工作副本离线安装锁定依赖后状态为 `ready`，审计为 0 个已知漏洞。
- 本次升级未修改业务仓库、未触发开发者工具、未发送验证码或签约。真实双提交仍须用 0.16.0 重新生成方案摘要并取得绑定批准。

## 2026-07-23 · 0.15.0 运行时数据动态选择

- 新增 `tapByRuntimeData`，规格与生成脚本只保存 `dataKey`、1 到 4 层 `selectorPath` 和 `exact`/`suffix` 匹配方式；真实值只在执行内存中从 `testData` 环境变量或显式运行时数据取得。
- `devtools` Adapter 可以逐层穿过原生节点和自定义组件，读取最终候选文本并点击唯一精确或尾号匹配；零匹配只做有界读取，多匹配立即失败，任何失败都发生在点击前且错误不包含运行时值。
- 动态选择只允许发生在首次 `commit` 前；选择器路径、数据键和匹配方式进入摘要绑定的用例、方案与证据，运行时值不进入用例、方案、Markdown/HTML/JSON 结果、错误或截图。
- 有状态示例升级为验证码双提交顺序：先选择运行时数据项，再发送验证码并验证成功，之后填写运行时验证码、勾选协议和最终提交；发送失败或结果未知时沿既有有状态停止规则不再继续。
- 旧规格和既有动作保持兼容，规格与结果继续使用结构版本 1；运行时版本升级到 `0.15.0`，`miniprogram-automator 0.12.1` 和依赖集合不变。
- 新增动态选择生成/持久化边界、准备阶段约束、嵌套组件、精确/尾号唯一匹配、零/多匹配失败、slot 查询归属和示例顺序回归；Node.js 22.23.1 与 24.12.0 均为 126/126 通过。
- Skill 结构校验通过；Node.js 24.12.0 隔离副本离线 `npm ci --omit=dev --ignore-scripts` 通过，依赖状态为 `ready`，审计为 0 个已知漏洞，除 `node_modules` 外与源文件零差异。
- 0.15.0 本机实体安装使用已确认银行卡尾号和唯一产品完成一次真实动态选择尝试：在银行卡点击前因规格把页面 slot 内容错误查询为 `van-swipe-cell` 组件内部节点，以 `RUNTIME_DATA_ELEMENT_NOT_FOUND` 终结；执行 1 次、无重试、0 个 `commit`、0 张截图，未发送验证码、未填写验证码、未勾协议、未签约。
- 最小回归确认 `.card-content` 应从声明它的 `.card-item` 直接查询；Skill 补充 slot 查询归属规则，修正后的业务规格同时改为点击唯一 `van-field` 组件。真实复验必须使用全新报告目录并重新取得用户批准，不复用或删除首次 claim。
- 用户重新批准后，修正规格在全新报告目录完成一次真实动态选择前向：按运行时尾号唯一选择银行卡，确认唯一产品，四个 `tapByRuntimeData` 和三个断言全部通过，结果为 `passed / verified`，执行 1 次且无重试。
- 通过结果包含 0 个 `commit`、0 张截图、0 个状态变化；未发送或填写验证码、未勾协议、未签约，生成脚本、方案、claim、journal 与三格式报告中均未出现运行时银行卡尾号。后台未独立验证，该结果不外推为验证码或签约业务链通过。

## 2026-07-23 · 0.14.0 无人值守隔离契约

- 新增可选 `executionControl`；旧规格缺省归一为 `supervised / current-session-allowed / user-approved / human-serialized`，继续允许人工监督场景使用当前开发者工具微信身份。
- 无人值守只接受 `dedicated-test-identity / dedicated-test-data / external-exclusive-lease` 组合；身份必须标记为必需，测试数据只能通过 `MINIPROGRAM_TEST_` 专用环境变量描述符注入，租约变量必须包含 `LEASE`。
- 新增 `--approve-unattended`；无人值守还必须用 `--approve-plan-digest` 绑定准备摘要。身份、数据、外部租约、独立批准或摘要任一缺失时，在 Adapter 启动和执行声明前失败关闭。
- Skill 只验证启动时外部租约证据存在，不获取、续期或保存租约，也不把该检查表述为跨主机锁；外部调度器仍负责在整个执行期间持有覆盖身份和测试数据的独占租约。
- 方案显示租约环境变量名；claim、journal、Markdown/HTML/JSON 结果只保留策略枚举、批准绑定和租约存在性，不保存租约实际值或运行时测试数据。
- 人工监督的有状态批准与无人值守批准可以同时绑定同一准备摘要；0.13.0 旧 claim 缺少执行控制字段时仍可按人工监督语义完成保守中断终结。
- 新增独立执行控制模块、无人值守示例、纯模块门禁、会话、CLI、有状态双重批准和秘密不落盘回归；Node.js 22.23.1 与 24.12.0 均为 120/120 通过。
- 运行时版本升级到 `0.14.0`；规格与结果继续使用结构版本 1，`miniprogram-automator 0.12.1` 和依赖集合不变。
- Node.js 24.12.0 隔离副本离线 `npm ci --omit=dev --ignore-scripts` 通过，审计为 0 个已知漏洞；旧间接依赖弃用警告继续作为 P2 风险。
- 0.14.0 的本机实体安装已使用未声明 `executionControl` 的全新公开只读规格完成一次真实微信开发者工具前向且未重试：规格真实归一为 `supervised / current-session-allowed / user-approved / human-serialized`，Node.js 24.12.0、标准 CLI，`/pages/index/index` 的四项 UI 断言与安全截图全部通过，结果为 `passed / verified`。
- 本次真实前向无提交动作、无业务状态变化，后台层未独立验证；它只证明人工监督兼容和真实 Adapter 链，不外推为真实专用身份、专用数据或外部租约调度已经闭环。

## 2026-07-23 · 0.13.0 中断终结协议

- `execution-claim.json` 升级为结构版本 2，在单次执行声明中保存无业务文本、无运行时输入的最小恢复快照；旧结构版本 1 仍可读取，但没有 journal 时拒绝猜测性终结。
- claim 后、任何 Adapter 动作前新增摘要链 `execution-journal.jsonl`；事件包含递增序号、前序摘要和自身 SHA-256，并同步落盘。
- 每个提交在调用 Adapter 前先写入 `commit-dispatching`；进程在该边界后中断时将对应提交保守归类为 `unknown`，后续提交保持 `not-attempted`。
- 新增 `finalize-interrupted --report-dir`：不启动 Adapter、不读取业务环境、不恢复会话、不重放动作，只依据 claim/journal 生成一次不可覆盖终结结果。
- 新增三格式终结产物的摘要绑定暂存发布，`result.json` 最后发布；进程在发布阶段中断时可以继续发布同一已暂存结果，不改写结论。
- journal 缺失、尾部截断、摘要篡改、claim 错配、已有终结结果或终结产物冲突都保持失败关闭。
- 正常与中断报告都记录 journal 路径和结果边界摘要；中断 journal 不保存运行时输入、目标选择器或原业务描述。
- 新增 journal、终结产物、CLI、claim-only 中断、真实子进程 `SIGKILL`、逐提交状态和部分生效对账回归；Node.js 22.23.1 与 24.12.0 均为 111/111 通过。
- 运行时版本升级到 `0.13.0`；测试规格和 `result.json` 继续使用结构版本 1，`miniprogram-automator` 版本及依赖集合不变。
- 0.13.0 的本机实体安装已使用全新公开只读用例完成一次真实微信开发者工具前向且未重试：Node.js 24.12.0、标准 CLI，`/pages/index/index` 的 `热门产品`、`.products-section`、`.product-card`、`.product-name` 四项 UI 断言与安全截图全部通过，结果为 `passed / verified`。
- 本次真实结果包含 claim v2、`execution-journal.jsonl` 路径和结果边界摘要；无提交动作、无业务状态变化，后台层未独立验证。真实公开只读通过不外推为真实微信身份双提交、后台或外部系统闭环。

## 2026-07-22 · 0.12.0 依赖准备体验

- 新增只读 `deps-status` 命令，报告 Skill 本地 `miniprogram-automator` 的精确期望版本、当前状态、安装命令、网络范围和写入范围。
- 新增显式 `install-deps --approve-dependency-install` 命令；只在 Node.js 22/24 下以无 Shell 方式调用 `npm ci --omit=dev --ignore-scripts`，且只向 Skill 自身 `node_modules` 和用户 npm 缓存/日志写入。
- 禁止从被测项目或全局依赖兜底；依赖缺失、版本不符、锁文件不一致或模块加载失败都保持失败关闭。
- 把真实 devtools 执行的依赖门禁前移到 `execution-claim.json` 之前，依赖未就绪不会消耗单次执行声明。
- `devtools` Adapter 统一使用依赖准备模块加载 SDK；移除任意外部模块与 npm CLI 覆盖，只接受 Skill 本地精确依赖和当前受支持 Node 配套的 npm CLI。
- `deps-status` 只验证锁文件、真实路径、版本和可读性，不执行依赖顶层代码；SDK 仅在获授权的真实 devtools 执行阶段加载。
- 运行时版本升级到 `0.12.0`，`miniprogram-automator` 继续精确锁定为 `0.12.1`。
- 恢复并持久化维护侧回归套件，新增 10 项依赖准备测试；Node.js 22.23.1 与 24.12.0 均完成 99/99 回归。
- 隔离副本完成一次离线依赖安装：安装前为 `install-required`，安装后为 `ready`，除 `node_modules` 外源文件零差异。
- 完成等价 `npx skills add` 目录复制模拟，复制后的 Skill 不依赖原路径且能独立输出安装计划。官方 `npx skills` CLI 在线获取被本机安全策略拒绝，未将模拟结果表述为真实 CLI 执行。
- 独立安全审查发现并修复外部 automator 覆盖、任意 npm CLI 覆盖和状态检查执行依赖顶层代码三项问题；复核结论为无阻断问题。
- 孵化源与本机实体 Skill 均已同步到 `0.12.0`；本机既有 `miniprogram-automator 0.12.1` 无需重装，`deps-status` 返回 `ready`。
- 0.12.0 真实开发者工具前向只执行一次且未重试：依赖门禁、SDK 加载、标准 CLI 启动和执行声明均成功，但测试规格误用未注册的 `/pages/home/index`，在导航阶段以 `AUTOMATION_FAILED` 结束；实际注册路由为 `/pages/index/index`。未执行 UI 断言、未截图、未产生状态变化。该结果不记为 0.12.0 完整 UI 前向通过。
- 随后使用已注册路由 `/pages/index/index` 创建全新用例和报告目录，完成一次新的 0.12.0 真实公开只读前向：执行 1 次、无重试，`passed / verified`，`热门产品`、`.products-section`、`.product-card`、`.product-name` 四项断言全部通过，并生成不含个人敏感数据的安全截图。未点击、未产生业务状态变化、未访问后台或数据库、未运行 Git；0.12.0 完整 UI 前向门禁由此通过。

## 2026-07-22 · Plugin 转 Skill 孵化候选

- 将 0.11.11 轻量 Plugin 中唯一的 `miniprogram-test` 能力重组为独立 Skill。
- 将 `runtime/*.js` 移入 Skill 自身的 [scripts/runtime](../../incubating/miniprogram-test/scripts/runtime)，修正所有相对模块路径。
- 保留四个规格/证据 JSON 资产并验证引用存在。
- 移除 `.codex-plugin/plugin.json`、marketplace、Plugin 包装和项目级 framework 概念。
- 报告运行时载体由 Plugin 改称 Skill，运行时版本从 Skill 根 `package.json` 读取。
- 将 memory 执行模式由 `plugin-self-test` 改为 `skill-self-test`。
- 将执行声明版本字段由 `pluginVersion` 改为 `skillVersion`。
- `miniprogram-automator` 改为只安装在 Skill 自身目录，不要求被测项目安装依赖。
- 新增旧 Plugin/业务仓库/缓存禁用引用、相对模块、资产存在性和符号链接门禁。
- Node.js 22.23.1 与 24.12.0 均完成 89/89 回归。

旧 Plugin 源目录和已安装缓存尚未删除；待 Skill 真实开发者工具前向通过后再执行退役。

## 2026-07-22 · Skill 隔离真实前向通过

- 将孵化 Skill 逐文件复制到隔离目录，并在 Skill 自身目录离线安装生产依赖。
- 使用 Node.js 24.12.0 和标准微信开发者工具 CLI 单次执行首页公开产品展示用例，无重试。
- 4/4 UI 断言通过：`热门产品`、`.products-section`、`.product-card`、`.product-name`。
- 执行结果为 `passed / verified`，证据层级为运行时/UI；后台层未独立验证。
- 生成测试方案、可读脚本、结构化结果、Markdown/HTML 报告及安全截图。
- 输出文件中未发现旧 Plugin 源目录、业务仓库、Codex Plugin 缓存或 `.codex-plugin` 引用。
- 测试产物仅写入 `/private/tmp/miniprogram-test-skill-forward-run-20260722`，未修改业务项目、业务数据或 Git 状态。

## 2026-07-22 · 本机实体安装完成

- 将孵化 Skill 以实体副本安装到 `/Users/lilongjian/.codex/skills/miniprogram-test`，未使用指向孵化仓库、业务仓库或 Plugin 缓存的符号链接。
- 使用 Node.js 24.12.0 在 Skill 自身目录离线安装锁定依赖，审计结果为 0 个已知漏洞。
- 安装目录通过 Skill 结构校验；与孵化目录比较时除 `node_modules` 外无差异。
- `miniprogram-automator` 从 Skill 自身目录解析成功。
- 对孵化目录、安装目录和维护文档执行引用审计，39 个文件中的 11 处引用全部可达；源码目录无符号链接和旧 Plugin 路径。
- 临时只读 Codex 子会话因本机 CLI 模型缓存兼容错误未返回结果，因此新会话自动发现仍待通过 Codex App 新任务验证。

## 2026-07-22 · Codex App 新任务发现通过

- 新 Codex App 任务实际加载 `/Users/lilongjian/.codex/skills/miniprogram-test/SKILL.md`。
- 新任务确认加载的是独立个人 Skill，不依赖 `miniprogram-testing` Plugin、GMZB/edoc 业务仓库或 Codex Plugin 缓存。
- 发现与加载验证全程只读，未执行测试、安装依赖或修改文件。
- 旧 Plugin 已满足退役前置条件；删除仍需按审核清单获得明确批准。

## 2026-07-22 · 旧 Plugin 全量退役完成

- 使用 Codex CLI 卸载 `miniprogram-testing@miniprogram-testing-team`，安装缓存由 CLI 正常清除。
- 使用 Codex CLI 注销 `miniprogram-testing-team` marketplace，配置中的 Plugin 与 marketplace 注册段均已消失。
- 删除业务仓库内旧 Plugin 源目录、旧个人 Plugin 源目录，以及仅包含旧条目的个人 marketplace 文件。
- 清理后复核 Codex Plugin 和 marketplace 列表，未发现旧 Plugin 加载项或注册项。
- 独立个人 Skill 再次通过结构校验、孵化源一致性检查、Node.js 24 依赖解析和引用审计。
- 退役过程使用临时回滚包保护；完整验证后不保留旧 Plugin 归档。
- 未运行 Git，未修改业务代码、小程序项目或业务数据。
