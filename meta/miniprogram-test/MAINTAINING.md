# miniprogram-test 维护约束

## 权威实现

孵化期权威实现是 [SKILL.md](../../incubating/miniprogram-test/SKILL.md)。维护前先完整读取本目录所有文件，再修改 Skill。

## 不可变约束

1. 保持 Skill 轻量，不在被测项目搭建 framework、manifest、Probe Pack、Runner Identity 或项目级依赖。
2. Skill 目录必须自包含，不得引用本 `meta/` 目录、旧 Plugin 源仓库、业务仓库或 Codex 安装缓存。
3. 所有相对模块、资产和 Markdown 链接必须在目标位置实际存在；不得用符号链接连接旧目录。
4. 业务提交只执行一次，未知结果不得重放，只允许独立只读对账。
5. Skill 更新前必须展示完整范围、兼容性、验证和回滚方案并获得用户批准。
6. 实际业务项目只作为实验对象，不执行 Git 提交。
7. 造数脚本必须先展示并获得批准；不允许清理时不得擅自删除数据。
8. 真实执行失败或卡顿只做有限排查，不循环重试。
9. 人工监督流程允许当前开发者工具身份；无人值守流程必须使用专用测试身份、专用测试数据和外部独占租约，并在执行声明前完成独立批准与摘要绑定。
10. 默认 Agent 已具备通用测试设计、代码阅读、调试和 UI 自动化能力；核心 Skill 只教微信小程序特有事实、证据标准和安全边界，不用固定步骤、动作词汇或示例限制陌生只读场景。
11. 自由度随风险变化：只读探索保持高自由度；需要可复算证据时使用确定性运行时；状态变化才进入低自由度、摘要绑定、单次执行与未知结果对账。
12. 页面切换恢复只能在断言总期限内重复取得当前页、查询选择器或读取文本；不得借恢复之名重放路由、点击、输入、请求或提交。
13. 五类公开点击动作成功后只允许复用统一页面稳定等待；等待不得重新定位或重放动作，提交点仍最多点击一次。
14. 自动化、基础设施和环境权限失败只能说明业务尚未验证；断言失败才能形成业务失败，任一提交未知时仍以 `unknown` 优先。
15. 页面稳定等待的缺省值保持 `800ms`；覆盖参数只能接受 `0` 到 `10000` 的整数并进入结果与报告。不改变已准备脚本的只读调参不重复请求业务批准。
16. `prepare` 必须在创建任何产物前拒绝疑似完整银行卡、验证码或凭据字面量；错误不得回显命中值，敏感测试数据只允许运行时注入。
17. 微信编译树父子节点可能重复暴露同一文案；业务项选择必须限定候选集合并证明唯一，不用业务项目特例或“任选第一个”消除歧义。
18. 有状态提交后优先验证认证业务后态；Toast/Modal 只在目标本身要求或没有更强后态时作为硬断言，漏采后仍保持未知并只读对账，不弱化 `expectDiagnostic` 的严格语义。

## 目录边界

Skill 发布目录只保留运行所需内容：

```text
incubating/miniprogram-test/
├── SKILL.md
├── agents/openai.yaml
├── assets/*.json
├── references/
│   ├── deterministic-runtime.md
│   └── stateful-safety.md
├── package.json
├── package-lock.json
└── scripts/
    ├── session.js
    └── runtime/*.js
```

维护账、覆盖记录、变更史和后续计划只保留在本 `meta/miniprogram-test/` 目录，不得从 Skill 反向引用。

回归测试保存在 `meta/miniprogram-test/tests/`，只属于维护侧，不随 Skill 分发。测试会优先读取 `MINIPROGRAM_TEST_SKILL_ROOT`，其次识别隔离测试旁的 `miniprogram-test/`，最后解析本仓库的孵化实现；每个候选都必须实际包含 `SKILL.md`，避免死链和陈旧副本。

## 变更后验证

至少执行：

1. Skill 结构验证；
2. Node.js 22 与 24 双版本确定性回归；
3. 相对模块、Skill 资产、Markdown 链接和符号链接扫描；
4. `npm ci --omit=dev --ignore-scripts` 锁文件验证；
5. source 与隔离副本一致性核查；
6. 涉及真实 Adapter 时，执行一次无状态真实开发者工具前向，不自动重试。

Node 双版本回归示例：

```bash
MINIPROGRAM_TEST_SKILL_ROOT=/Users/lilongjian/Projects/AI/skill-forge/incubating/miniprogram-test \
  <Node22绝对路径> --test meta/miniprogram-test/tests/*.test.js

MINIPROGRAM_TEST_SKILL_ROOT=/Users/lilongjian/Projects/AI/skill-forge/incubating/miniprogram-test \
  <Node24绝对路径> --test meta/miniprogram-test/tests/*.test.js
```

分发后的依赖准备必须只通过 Skill 统一入口验证：先运行 `session.js deps-status`；只有用户看到安装计划并明确批准后，才运行 `session.js install-deps --approve-dependency-install`。不得用业务项目的 `node_modules`、全局模块或手工 `npm install` 掩盖缺失依赖。
