const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const skillRoot = require('./skill-root');
const skillPath = path.join(skillRoot, 'SKILL.md');
const runtimeReferencePath = path.join(skillRoot, 'references/deterministic-runtime.md');
const statefulReferencePath = path.join(skillRoot, 'references/stateful-safety.md');
const agentsPath = path.join(skillRoot, 'agents/openai.yaml');
const statefulExamplePath = path.join(skillRoot, 'assets/test-spec.stateful.example.json');
const unattendedExamplePath = path.join(skillRoot, 'assets/test-spec.unattended.example.json');
const sessionScriptPath = path.join(skillRoot, 'scripts/session.js');

test('Skill 只保留小程序专属契约，不教授 Agent 通用测试与调试方法', () => {
  const skill = fs.readFileSync(skillPath, 'utf8');
  assert.match(skill, /默认 Agent 已具备.*测试设计.*代码阅读.*调试/s);
  assert.match(skill, /只补充微信小程序特有事实、证据.*安全边界/s);
  assert.match(skill, /缺少预置动作.*不等于.*unsupported/s);
  assert.match(skill, /只读.*不要求.*session\.js/s);
  assert.match(skill, /状态变化.*低自由度.*确定性/s);
  assert.match(skill, /businessOutcome.*executionStatus.*unsupported/s);
  assert.doesNotMatch(skill, /先自主侦察源码与运行时/);
  assert.doesNotMatch(skill, /先判断场景需要什么能力/);
  assert.doesNotMatch(skill, /先测试用户真正关心的行为/);
  assert.doesNotMatch(skill, /工具失败时先判断是选择器、时序、权限、环境/);
  assert.doesNotMatch(skill, /临时探针或一次性脚本/);
});

test('Skill 用渐进披露区分核心指导、确定性运行时和有状态安全协议', () => {
  const skill = fs.readFileSync(skillPath, 'utf8');
  assert.match(skill, /指导与安全规范.*不是封闭测试框架/s);
  assert.match(skill, /只读.*不要求.*session\.js/s);
  assert.match(skill, /references\/deterministic-runtime\.md/);
  assert.match(skill, /references\/stateful-safety\.md/);
  assert.doesNotMatch(skill, /tapByRuntimeData|tapBySelectorPath|fillBySelectorPath|commitBySelectorPath/);

  const runtimeReference = fs.readFileSync(runtimeReferencePath, 'utf8');
  assert.match(runtimeReference, /session\.js deps-status/);
  assert.match(runtimeReference, /session\.js prepare/);
  assert.match(runtimeReference, /session\.js run/);
  assert.match(runtimeReference, /tapByRuntimeData/);
  assert.match(runtimeReference, /AUTOMATION_READ_TIMEOUT/);

  const statefulReference = fs.readFileSync(statefulReferencePath, 'utf8');
  assert.match(statefulReference, /execution-claim\.json/);
  assert.match(statefulReference, /execution-journal\.jsonl/);
  assert.match(statefulReference, /不自动重试/);
  assert.match(statefulReference, /只读对账/);

  const agents = fs.readFileSync(agentsPath, 'utf8');
  assert.match(agents, /display_name:\s*"微信小程序测试指导"/);
  assert.match(
    agents,
    /default_prompt:\s*".*\$miniprogram-test.*测试方案.*可读脚本.*分层证据报告.*"/,
  );
});

test('核心 Skill 是自包含、轻量且证据诚实的入口', () => {
  const skill = fs.readFileSync(skillPath, 'utf8');
  assert.doesNotMatch(skill, /\[TODO:/);
  assert.match(skill, /自然语言功能目标或用户提供的测试用例/);
  assert.match(skill, /测试方案、可读测试脚本和测试报告/);
  assert.match(skill, /只读测试.*不因普通流程重复请求确认/s);
  assert.match(skill, /发送验证码、造数、绑定、签约、支付、删除、清理/);
  assert.match(skill, /允许在业务项目中落地.*测试方案.*可读脚本.*报告.*证据/s);
  assert.match(skill, /不得提交这些产物/);
  assert.match(skill, /不修改业务源码、依赖或配置.*不建立持久化测试框架/s);
  assert.doesNotMatch(skill, /manifest、setup-state、framework 副本、Probe Pack/);
  assert.match(skill, /memory Adapter.*不能冒充真实微信开发者工具测试/s);
  assert.match(skill, /敏感值只在运行时注入/);
  assert.doesNotMatch(skill, /miniprogram-testing-plugin|\.codex-plugin|plugins\/miniprogram-testing/);
  assert.doesNotMatch(skill, /GMZB|edoc-weixin-fe|meta\/miniprogram-test/);
});

test('确定性参考保留单一入口、兼容命令和动作语义', () => {
  const reference = fs.readFileSync(runtimeReferencePath, 'utf8');
  assert.match(reference, /<Skill 目录>\/scripts\/session\.js <command>/);
  assert.match(reference, /session\.js deps-status/);
  assert.match(reference, /session\.js install-deps --approve-dependency-install/);
  assert.match(reference, /npm ci --omit=dev --ignore-scripts/);
  assert.match(reference, /不得静默安装.*不得在被测项目安装依赖/s);
  assert.match(reference, /session\.js prepare/);
  assert.match(reference, /session\.js run/);
  assert.match(reference, /--approve-state-change/);
  assert.match(reference, /--approve-unattended/);
  assert.match(reference, /Node\.js.*22\/24/s);
  assert.match(reference, /--cli-path.*WECHAT_DEVTOOLS_CLI.*macOS.*Windows/s);
  assert.match(reference, /AUTOMATION_PORT_PERMISSION_DENIED/);
  assert.match(reference, /--route-settle-ms/);
  assert.match(reference, /不改变.*执行脚本.*不需要重新取得业务批准/s);
  assert.match(reference, /cases\/<run-id>\/<case-id>\.js/);
  assert.match(reference, /execution-claim\.json/);
  assert.match(reference, /RUN_ALREADY_CLAIMED/);
  assert.match(reference, /session\.js finalize-interrupted/);
  assert.match(reference, /execution-journal\.jsonl/);
  assert.match(reference, /commit-dispatching/);
  assert.match(reference, /SCREENSHOT_ALREADY_EXISTS/);
  assert.match(reference, /session\.js reconcile/);
  assert.match(reference, /session\.js attach-evidence/);
  assert.match(reference, /tapBySelectorPath/);
  assert.match(reference, /fillBySelectorPath/);
  assert.match(reference, /commitBySelectorPath/);
  assert.match(reference, /编译后运行时树/);
  assert.match(reference, /不得把源码中的 `slot` 或 `custom-class` 属性直接当作运行时属性选择器/);
  assert.match(reference, /带连字符的裸自定义组件标签/);
  assert.match(reference, /属性选择器可能直接命中组件内部原生节点/);
  assert.match(reference, /复合选择器/);
  assert.match(reference, /零匹配.*失败层级/s);
  assert.match(reference, /所有 automator 选择器查询和文本读取.*有界超时/s);
  assert.match(reference, /AUTOMATION_READ_TIMEOUT/);
  assert.match(reference, /页面切换.*重新取得当前页/s);
  assert.match(reference, /只重试.*读取.*不重放.*点击.*提交/s);
  assert.match(reference, /持续挂起.*AUTOMATION_READ_TIMEOUT/s);
  assert.match(reference, /PERSISTENT_SENSITIVE_LITERAL/);

  const readOnlyExample = JSON.parse(fs.readFileSync(
    path.join(skillRoot, 'assets/test-spec.example.json'),
    'utf8',
  ));
  assert.equal(readOnlyExample.steps.filter((step) => step.action === 'expectDiagnostic').length, 1);
  const statefulExample = JSON.parse(fs.readFileSync(statefulExamplePath, 'utf8'));
  assert.equal(statefulExample.mode, 'stateful');
  const statefulCommits = statefulExample.steps.filter((step) => (
    step.action === 'commit' || step.action === 'commitBySelectorPath'
  ));
  assert.equal(statefulCommits.length, 2);
  assert.equal(statefulCommits[0].commitId, 'send-verification-code');
  assert.equal(statefulCommits[1].commitId, 'submit-business-change');
  assert.equal(statefulExample.steps.filter((step) => step.action === 'tapByRuntimeData').length, 2);
  assert.equal(statefulExample.steps.filter((step) => step.action === 'fillBySelectorPath').length, 1);
  assert.equal(statefulExample.steps.filter((step) => step.action === 'tapBySelectorPath').length, 2);
  assert.ok(
    statefulExample.steps.findIndex((step) => step.commitId === 'send-verification-code')
      < statefulExample.steps.findIndex((step) => step.dataKey === 'verificationCode'),
  );
  assert.equal(statefulExample.steps.filter((step) => step.action === 'arrangePageData').length, 1);
  assert.equal(statefulExample.submissionPolicy.uiAttempts, 1);
  assert.equal(statefulExample.executionControl.supervision, 'supervised');

  const sessionScript = fs.readFileSync(sessionScriptPath, 'utf8');
  assert.match(sessionScript, /require\('\.\/runtime\/session'\)/);
  assert.match(sessionScript, /cliSource:\s*cli\.source/);
  assert.match(sessionScript, /approve-unattended/);
});

test('确定性参考限制编译树重复文案点击并优先限定候选集合', () => {
  const reference = fs.readFileSync(runtimeReferencePath, 'utf8');
  assert.match(reference, /父子节点.*重复暴露.*文案/s);
  assert.match(reference, /全页面文本.*tap/s);
  assert.match(reference, /限定.*候选集合.*tapByRuntimeData/s);
  assert.match(reference, /只读探针.*唯一性/s);
});

test('有状态参考保留批准、一次执行、未知结果和无人值守边界', () => {
  const reference = fs.readFileSync(statefulReferencePath, 'utf8');
  assert.match(reference, /发送验证码与确认提交是两个独立提交点/);
  assert.match(reference, /uiAttempts.*固定为 1/s);
  assert.match(reference, /UI 只点击一次.*网络只提交一次/s);
  assert.match(reference, /--approve-state-change.*--approve-plan-digest/s);
  assert.match(reference, /dedicated-test-identity/);
  assert.match(reference, /dedicated-test-data/);
  assert.match(reference, /external-exclusive-lease/);
  assert.match(reference, /execution-claim\.json/);
  assert.match(reference, /execution-journal\.jsonl/);
  assert.match(reference, /commit-dispatching.*可能已经发出/s);
  assert.match(reference, /不自动重试.*只读对账/s);
  assert.match(reference, /finalize-interrupted/);
  assert.match(reference, /commitEffect/);
  assert.match(reference, /reconciledBusinessOutcome/);
  assert.match(reference, /刷脸.*人工步骤前.*正常收尾/s);
  assert.match(reference, /新的 `run-id`.*独立.*只读后态验证/s);
  assert.match(reference, /不复用.*原报告目录.*不把用户操作.*Agent.*提交.*UI 尝试/s);

  const unattendedExample = JSON.parse(fs.readFileSync(unattendedExamplePath, 'utf8'));
  assert.equal(unattendedExample.executionControl.supervision, 'unattended');
  assert.equal(unattendedExample.identity.source, 'dedicated-test-identity');
  assert.equal(unattendedExample.executionControl.dataPolicy, 'dedicated-test-data');
  assert.equal(unattendedExample.executionControl.concurrencyPolicy, 'external-exclusive-lease');
  const reconciliationExample = JSON.parse(fs.readFileSync(
    path.join(skillRoot, 'assets/reconciliation-evidence.example.json'),
    'utf8',
  ));
  assert.equal(reconciliationExample.schemaVersion, 1);
  assert.equal(reconciliationExample.commitEffect, 'applied');
});

test('有状态结果优先使用认证业务后态且不让瞬时诊断阻断强证据', () => {
  const reference = fs.readFileSync(statefulReferencePath, 'utf8');
  assert.match(reference, /认证业务.*后态.*优先/s);
  assert.match(reference, /Toast.*补充诊断/s);
  assert.match(reference, /目标本身.*Toast.*硬断言/s);
  assert.match(reference, /诊断事件.*未知.*只读对账/s);

  const statefulExample = JSON.parse(fs.readFileSync(statefulExamplePath, 'utf8'));
  const finalCommitIndex = statefulExample.steps.findIndex((step) => (
    step.commitId === 'submit-business-change'
  ));
  const finalSteps = statefulExample.steps.slice(finalCommitIndex + 1);
  assert.ok(finalSteps.some((step) => (
    step.action === 'expectText' || step.action === 'expectVisible'
  )));
  assert.equal(finalSteps.some((step) => step.action === 'expectDiagnostic'), false);
});

test('确定性命令后按固定字段有界收尾', () => {
  const reference = fs.readFileSync(runtimeReferencePath, 'utf8');
  assert.match(reference, /有界收尾/);
  assert.match(reference, /每次命令退出后立即进入有界收尾/);
  assert.match(reference, /不遍历项目、历史报告或无关代码/);
  assert.match(reference, /executionStatus.*businessOutcome.*UI 尝试次数.*逐提交效果/s);
  assert.match(reference, /不自动重试/);
  assert.match(reference, /结论、证据边界、产物和必要后续/);
});
