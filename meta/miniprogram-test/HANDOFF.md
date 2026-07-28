# miniprogram-test 当前状态与续接

更新时间：2026-07-28

单页恢复入口：[STATE.md](STATE.md)。本文件保留详细交接背景与完整续接 Prompt。

## 当前定位

`miniprogram-test` 是一个孵化中的轻量指导与安全规范：接收自然语言功能目标或现成测试用例，输出测试方案、可读脚本与分层证据报告。它默认 Agent 已具备通用测试、代码阅读、调试和工具选择能力，只补充微信小程序专属约束、证据语义和状态变化安全边界。

## 当前状态

- 目标实现：[SKILL.md](../../incubating/miniprogram-test/SKILL.md)
- 运行时基线：`0.18.2`
- 0.18.2 已完成与签约无关的真实陌生有状态贷款线索前向：三项固定产物完整生成，首次重复文案选择在提交前安全失败，修正后最终提交只点击一次；原始结果因 Toast 漏采为 `unknown`，只读对账确认业务 `verified`，业务项目产物未提交
- 确定性参考要求微信编译树父子节点重复文案时限定候选集合并使用 `tapByRuntimeData` 唯一匹配，不用全页面文本点击或项目特例
- 有状态安全参考要求最终提交优先验证认证业务后态；Toast/Modal 只作补充诊断或目标合约，漏采后保持未知并只读对账，不放宽 `expectDiagnostic`
- 0.18.2 核心 Skill、运行时代码、CLI、动作、规格/结果结构和依赖不变；Node 22/24 与无依赖隔离副本均 160/160，Node 24 离线安装、个人同步和依赖 `ready` 通过
- 0.18.1 新增有界可选参数 `run --route-settle-ms <0-10000>`，默认仍为 `800ms`；实际值进入执行声明、结果和报告，等待不重新定位或重放动作
- 0.18.1 在 `prepare` 写入产物前拒绝疑似完整银行卡、验证码或凭据字面量，返回不回显命中值的 `PERSISTENT_SENSITIVE_LITERAL`
- 只读探针、环境授权和不改变已准备脚本的等待调参无需重复业务批准；数据、选择、顺序、提交点、摘要或副作用变化仍需重新批准
- 0.18.0 按删减优先重写核心契约：删除需求补问、源码侦察、工具选择、失败诊断、测试优先级和工具枚举等通用教程；核心由 87 行、7160 字节收敛为 74 行、4935 字节
- 0.18.0 明确业务项目可落地本轮测试方案、可读脚本、报告和证据，但不得提交；默认不修改业务源码、依赖或配置，不建立持久化测试框架
- 0.18.0 保持运行时代码、CLI、动作集合、规格/结果结构、参考协议和依赖不变；契约测试先红后绿，Node 22、Node 24 与无依赖隔离副本均为 154/154，离线安装后依赖 `ready` 且 0 漏洞
- Skill 0.17.0 已把核心契约收敛为行为原则、证据契约和风险边界；确定性 CLI/动作协议与有状态安全协议拆为两份按需参考。陌生只读场景不强制 `session.js`，不得因缺少预置动作、首次脚本失败或尚未侦察而判定不支持
- 0.17.0 保持 0.16.3 运行时代码、规格结构、动作集合、依赖与 CLI 兼容；本次先重构定位，不修复 run05，也不准备 run06
- 0.17.1 将 run05 暴露的页面切换竞态闭合为通用有界读取恢复：过渡页选择器或 `currentPage` 挂起时，在原断言总期限内重新取得稳定当前页；只重试当前页、选择器与文本读取，不重放路由、点击、输入、请求或提交
- 0.17.1 保持规格/结果结构、动作集合、依赖和 CLI 兼容；运行时数据选择与嵌套选择器路径的实际点击最多一次，稳定页缺目标返回普通断言/未找到错误，持续挂起仍返回 `AUTOMATION_READ_TIMEOUT`
- 0.17.2 的新真实只读前向证明 0.17.1 仍会在返回点击后立即读取过渡页并污染连接；五类公开点击动作现统一等待 `routeSettleMs`，默认 `800ms`，再返回给后续步骤。等待不重新定位、不重放点击或提交，0.17.1 的读恢复保留为兜底
- 自动化、基础设施与环境权限失败现在只形成业务 `not-verified`；明确断言失败仍为 `failed`，未知提交仍优先为 `unknown`
- 三个未泄露预期答案的独立陌生只读前向已通过：列表状态恢复、Vant 弹层跨页选择、相机/授权都能自主选择工具，识别潜在状态变化并诚实限制证据层级，没有把缺少专用动作误报为不支持
- Node.js 22.23.1：158/158 通过
- Node.js 24.12.0：158/158 通过
- Node 24 无依赖隔离副本离线安装后依赖 `ready`；个人 Skill 0.18.1 已同步，结构、源/隔离/安装一致性和零符号链接通过，依赖 `ready`
- 0.18.1 全新真实只读前向 `20260724-route-settle-readonly-0181` 单次 `passed / verified`：显式 `routeSettleMs: 2000`，7 个动作与断言全部通过，0 commit、0 截图、无重试
- 0.17.2 全新真实认证只读前向 `navigation-back-readonly-20260723-03` 单次通过：从签约页进入银行卡选择页、点击唯一返回控件并断言“办理签约”，`passed / verified`，7/7 checkpoint、0 commit、0 截图、无重试，未选择银行卡或产品，未发送或填写验证码，未确认协议，未签约
- Skill 结构与引用检查：通过
- Skill 本地依赖锁文件安装：通过，0 个已知漏洞
- 分发依赖准备：已提供 `deps-status` 与显式获批的 `install-deps`；缺失依赖不会生成执行声明
- 分发复制验证：等价隔离复制通过；官方 `npx skills` CLI 在线获取因本机安全策略未执行
- Skill 0.11.11 真实微信开发者工具前向：已通过；隔离实体副本单次执行，4/4 UI 断言通过，含安全截图
- Skill 0.12.0 真实完整前向：已通过；使用已注册路由 `/pages/index/index` 的全新用例单次执行，4/4 UI 断言通过，结果为 `passed / verified`，含安全截图
- Skill 0.13.0 中断协议与真实完整前向：已通过 claim-only、write-ahead 提交、真实子进程 `SIGKILL`、不可覆盖终结、终结产物恢复和逐提交部分生效对账回归；本机实体安装以 Node.js 24.12.0 单次完成 4/4 UI 断言与安全截图，结果为 `passed / verified`，claim v2 与 journal 摘要进入最终结果
- Skill 0.14.0 无人值守隔离契约与真实兼容前向：已闭合 supervised 缺省兼容、专用身份/数据/外部租约组合、独立批准、摘要绑定、claim 前失败关闭和租约值不落盘；Node 双版本 120/120，本机实体安装以未声明执行控制的全新规格单次完成 4/4 UI 断言与安全截图，结果为 `passed / verified`
- Skill 0.15.0 运行时动态选择：已闭合数据键/选择器路径/匹配方式摘要绑定、跨嵌套组件唯一精确或尾号匹配、零/多匹配点击前失败、真实值不落盘、首次提交前门禁和 slot 查询归属；Node 双版本 126/126，结构校验和隔离离线安装通过。首次真实动态选择因 slot 路径错误在银行卡点击前失败且未重试；用户重新批准后，修正规格在全新目录按运行时尾号选择银行卡并确认唯一产品，`passed / verified`，0 commit、0 截图、无业务副作用，尾号未落盘
- Skill 0.16.0 嵌套组件交互：已新增逐层唯一的 `tapBySelectorPath`、`fillBySelectorPath`、`commitBySelectorPath`，嵌套输入不落盘，嵌套提交继承 write-ahead journal、点击前未发出、点击后未知和后续动作停止边界；首次真实双提交在发送验证码路径解析阶段安全失败，两个提交均未点击且没有自动重试
- Skill 0.16.1 编译树路径修正：真实无提交探针确认 `slot` / `custom-class` 源码属性不可直接查询，验证码字段内部路径、协议确认路径和 `.confirm-button` 均唯一；失败错误新增层级但不泄露选择器或运行时值，Node 双版本 133/133。真实双提交尚未重跑
- Skill 0.16.1 真实认证只读前向：本机实体只执行一次且未重试，协议入口与 `van-dialog → van-button → button` 动作成功，0 commit、0 截图；但 `expectVisible("van-dialog")` 把裸组件标签当成文本，形成一个独立断言失败并使整体失败
- 0.16.1 修正后的双提交方案已准备：run-id `signcard-double-submit-20260723-03`，摘要 `sha256:72124b132969fdb516008d6160ed85c24ac9c8dbfb2cf6822949b1627980a2ba`，发送验证码和最终签约路径均来自真实只读编译树探针；当前只有用例和方案，没有 claim/journal，必须等待新的摘要绑定批准
- `signcard-double-submit-20260723-03` 已获摘要绑定批准并只执行一次：选卡和唯一产品确认通过，发送路径在 placeholder 后第 3 层 `van-button` 零匹配；journal 明确为 `commit-not-dispatched`，两个提交均未尝试、0 次点击、0 截图，无验证码或签约副作用且未重试
- Skill 0.16.2 已修复裸自定义组件标签识别，并用真实无提交探针确认 placeholder 直接命中原生 `input`、发送按钮由稳定容器内复合 CSS 唯一命中；Node 双版本 134/134、结构和隔离离线安装通过，个人 Skill 已同步且依赖 `ready`
- Skill 0.16.2 真实认证只读前向已通过：全新运行 `selector-path-readonly-20260723-02` 单次完成签约弹窗、裸 `van-dialog` 可见性和协议确认嵌套路径验证，`passed / verified`，0 commit、0 截图、无重试
- `signcard-double-submit-20260723-04` 已获摘要绑定批准并只执行一次：进入银行卡选择页后超过 5 分钟无终态，journal 只到 `adapter-started` 且无 `commit-dispatching`；终止并不可覆盖终结后，两个提交均 `not-attempted`、UI 点击 0 次，未发送验证码、未签约、0 截图且未重试
- 0.16.2 曾发现 automator 的 `context.$$` 或 `element.text()` 永不返回时 Adapter 自身 `timeoutMs` 不生效，最小夹具连续两次稳定复现；当时 journal 也缺少普通动作 checkpoint，无法从终结产物区分具体挂起读取。该历史缺口已由 0.16.3 闭合
- Skill 0.16.3 已闭合上述 P0：所有 automator 选择器查询和文本读取都有 Adapter 自身有界超时并以 `AUTOMATION_READ_TIMEOUT` 失败；普通非提交动作写入只含 `actionIndex` / 白名单 `action` 的 starting/completed checkpoint，中断恢复最多返回脱敏后的最后动作状态，提交边界不变
- Skill 0.16.3 已按 TDD 取得 4 个核心用例和 Skill 契约的红绿证据；Node.js 24.12.0 为 137/137，Node.js 22.23.1 初次并行有一次瞬时失败、随后连续两次顺序全量均为 137/137；结构、隔离复制、离线安装、源/隔离一致性、0 漏洞审计和个人 Skill 同步均通过
- Skill 0.16.3 真实认证只读前向 `signcard-precommit-readonly-20260723-01` 已单次通过：13 个普通动作 starting/completed 成对，`passed / verified`，0 commit、0 截图、无重试、无业务副作用，银行卡尾号与验证码未落盘
- `signcard-double-submit-20260723-05` 已按摘要 `sha256:28e770ca05382c899e3d5e3eb6fa1fc3d88872b9954a5f447b32b153847f6764` 获批并只执行一次：选卡完成后，页面切换期间的 `expectText` 在 30 秒后以 `AUTOMATION_READ_TIMEOUT` 失败；两个提交均 `not-attempted`、UI 尝试 0 次，未发送验证码、未填码、未确认协议、未签约、0 截图且未重试。最小诊断将其定位为点击触发 `navigateBack` 与后续读取之间的通用时序竞争，不是业务失败或场景不支持
- 本机安装：`/Users/lilongjian/.codex/skills/miniprogram-test`，实体副本，结构、依赖、相对引用和旧路径扫描均通过
- 新会话发现：已通过；Codex App 新任务实际加载 `/Users/lilongjian/.codex/skills/miniprogram-test/SKILL.md`，并确认不依赖旧 Plugin、业务仓库或 Plugin 缓存
- 旧 Plugin：已全量退役，不再作为运行入口或回滚源

## 旧 Plugin 退役结果

- `miniprogram-testing@miniprogram-testing-team` 已通过 Codex CLI 卸载。
- `miniprogram-testing-team` marketplace 已通过 Codex CLI 注销。
- 业务仓库旧源、旧个人源和陈旧个人 marketplace 文件均已删除。
- 安装缓存由 Codex CLI 正常清除，没有以手工删缓存代替卸载。
- Codex 配置、Plugin 列表和 marketplace 列表均不再包含旧加载项或注册项。
- 独立个人 Skill 仍从 `/Users/lilongjian/.codex/skills/miniprogram-test/SKILL.md` 加载，并与孵化源保持一致。

当前可迁移能力包括公开只读、认证只读、提交前按运行时数据唯一选择、逐层唯一的嵌套点击/输入/提交、编译树选择器规则、所有 automator 读取的自身有界超时、成功点击后的有界可调稳定等待、页面切换期只读重取当前页、准备期敏感字面量门禁、脱敏普通动作 checkpoint、诚实业务结论、失败层级、单次有状态提交门禁、报告与截图、不可覆盖执行声明、摘要链 journal、不可覆盖中断终结、显式 Skill 本地依赖准备、人工监督/无人值守执行控制、独立证据附件和未知结果对账。0.18.0 已删除核心中的通用过程教程，0.18.1 又用全新真实只读前向证明可调等待进入实际执行链；与签约无关、未泄露解法的独立陌生场景前向仍待完成。当前测试环境的签约候选顺序为选择银行卡、选择产品、发送模拟验证码、填写默认模拟值 `111111`、确认协议、确认签约；发送必须先于填写，失败或未知时停止。run05 与两个 0.17.1 真实失败前向均已终结并保留，不得复用、删除、重跑或改写。无人值守的资格与本地失败关闭已闭合，但真实专用身份、专用数据和外部租约调度尚未实跑；复杂业务的主要缺口仍是真实微信身份双提交链、真实无人值守调度和 Windows 前向，详见 BACKLOG.md。

## 新会话续接 Prompt

```text
继续完善 skill-forge 中孵化的 miniprogram-test Skill。

请先只读完整阅读：

1. /Users/lilongjian/Projects/AI/skill-forge/CLAUDE.md
2. /Users/lilongjian/Projects/AI/skill-forge/meta/README.md
3. /Users/lilongjian/Projects/AI/skill-forge/meta/miniprogram-test/STATE.md
4. /Users/lilongjian/Projects/AI/skill-forge/meta/miniprogram-test/MAINTAINING.md
5. /Users/lilongjian/Projects/AI/skill-forge/meta/miniprogram-test/BACKLOG.md
6. /Users/lilongjian/Projects/AI/skill-forge/meta/miniprogram-test/COVERAGE.md
7. /Users/lilongjian/Projects/AI/skill-forge/meta/miniprogram-test/CHANGELOG.md
8. /Users/lilongjian/Projects/AI/skill-forge/meta/miniprogram-test/HANDOFF.md
9. /Users/lilongjian/Projects/AI/skill-forge/incubating/miniprogram-test/SKILL.md

先核对目标 Skill 的实际文件、版本、相对模块引用、资产引用、依赖状态和 Node 22/24 回归结果。Skill 内不得引用旧 GMZB/edoc 业务仓库、旧 miniprogram-testing-plugin、Codex Plugin 缓存或 meta 目录；所有文件引用必须真实存在，不允许符号链接或死链。

工作重心是 Skill。真实小程序项目只作为实验对象，不执行 Git 提交。普通只读流程不反复确认；状态变化、造数、签约、支付、依赖安装或其他安全操作才暂停。wx.login + refreshByCode 并覆盖本地 Token 无需单独确认。造数脚本必须先展示并获得批准。真实执行不自动重试，未知提交只允许只读对账。当前暂不继续证据脱敏优化。

Skill 0.18.1 已在 0.18.0 的删减核心上增加有界可调页面稳定等待和准备期敏感字面量门禁；默认仍为 800ms，规格/结果结构、动作和依赖不变。Node 22 与 Node 24 均为 158/158，隔离副本离线安装依赖 ready，个人 Skill 已同步并核对一致。全新真实只读前向显式使用 2000ms，单次 passed / verified，0 commit、0 截图、无重试，执行声明和结果均记录实际等待。下一步优先用一个与签约无关、未泄露解法的真实陌生场景验证方案、脚本、报告和实际运行结论能否完整产出。run05 与两个 0.17.1 真实失败前向均不得复用、删除、重跑或改写；任何有状态运行都必须重新生成方案摘要并取得绑定批准。任何未来 Skill 运行时更新前仍须展示完整变更、兼容性、验证与回滚方案，等待批准后再修改。
```
