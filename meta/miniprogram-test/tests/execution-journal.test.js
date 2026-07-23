const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const skillRoot = require('./skill-root');

const { claimExecution, readExecutionClaim } = require(path.join(skillRoot, 'scripts/runtime/artifact-integrity'));
const {
  createExecutionJournal,
  openExecutionJournal,
} = require(path.join(skillRoot, 'scripts/runtime/execution-journal'));

function reportDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-journal-'));
}

function snapshot() {
  return {
    case: {
      mode: 'stateful',
      inputSource: 'provided-spec',
      evidenceLevels: ['runtime-ui'],
      screenshotPolicy: 'safe-only',
      cleanupPolicy: 'not-allowed',
      identityRequired: true,
      stateChangeCount: 1,
      arrangementIds: [],
      commitIds: ['send-code', 'confirm-sign'],
      verificationLayers: [{ layer: 'runtime-ui', status: 'planned' }],
      submissionPolicy: {
        uiAttempts: 1,
        clientReplayRisk: 'possible',
        networkAttemptsObservable: false,
        reason: '请求封装可能在认证刷新后重放',
      },
    },
    contract: {
      preparedDigest: 'sha256:contract',
      actualDigest: 'sha256:contract',
      approvedDigest: 'sha256:contract',
      approvalBound: true,
    },
    runtime: {
      skillVersion: '0.13.0',
      nodeVersion: process.version,
      nodeBootstrap: 'current-process',
      adapter: 'test-double',
      executionMode: 'test-double',
      devtoolsCliSource: 'not-applicable',
    },
    startedAt: new Date().toISOString(),
  };
}

function claim(report, recoverySnapshot = snapshot()) {
  return claimExecution({
    reportDir: report,
    contractDigest: 'sha256:contract',
    caseId: 'TC-JOURNAL-001',
    skillVersion: '0.13.0',
    recoverySnapshot,
  });
}

test('journal 以 claim 绑定的摘要链持久化有限执行事件', () => {
  const report = reportDir();
  const executionClaim = claim(report);
  const journal = createExecutionJournal({ reportDir: report, executionClaim, snapshot: snapshot() });

  journal.record('adapter-starting');
  journal.record('adapter-started');
  journal.record('commit-dispatching', { commitId: 'send-code' });

  const reopened = openExecutionJournal({
    reportDir: report,
    executionClaim: readExecutionClaim(report),
  });
  assert.equal(reopened.events.length, 4);
  assert.equal(reopened.events[3].type, 'commit-dispatching');
  assert.match(reopened.digest, /^sha256:[a-f0-9]{64}$/);
});

test('普通动作 checkpoint 只接受动作序号和白名单动作类型', () => {
  const report = reportDir();
  const executionClaim = claim(report);
  const journal = createExecutionJournal({ reportDir: report, executionClaim, snapshot: snapshot() });

  assert.throws(
    () => journal.record('action-starting', {
      actionIndex: 1,
      action: 'tapByRuntimeData',
      selectorPath: ['.card-list', '.card-item'],
      runtimeValue: 'sensitive-runtime-value',
    }),
    (error) => error.code === 'EXECUTION_JOURNAL_EVENT_INVALID',
  );
  assert.throws(
    () => journal.record('action-starting', { actionIndex: 1, action: 'unknownAction' }),
    (error) => error.code === 'EXECUTION_JOURNAL_EVENT_INVALID',
  );

  journal.record('action-starting', { actionIndex: 1, action: 'tapByRuntimeData' });
  journal.record('action-completed', { actionIndex: 1, action: 'tapByRuntimeData' });
  const reopened = openExecutionJournal({
    reportDir: report,
    executionClaim: readExecutionClaim(report),
  });

  assert.deepEqual(
    reopened.events.slice(-2).map((event) => ({ type: event.type, data: event.data })),
    [
      { type: 'action-starting', data: { actionIndex: 1, action: 'tapByRuntimeData' } },
      { type: 'action-completed', data: { actionIndex: 1, action: 'tapByRuntimeData' } },
    ],
  );
  assert.doesNotMatch(fs.readFileSync(journal.path, 'utf8'), /card-list|sensitive-runtime-value/);
});

test('journal 摘要篡改或不完整尾部都失败关闭', () => {
  const tamperedReport = reportDir();
  const tamperedClaim = claim(tamperedReport);
  const tamperedJournal = createExecutionJournal({
    reportDir: tamperedReport,
    executionClaim: tamperedClaim,
    snapshot: snapshot(),
  });
  tamperedJournal.record('adapter-starting');
  const journalPath = tamperedJournal.path;
  const lines = fs.readFileSync(journalPath, 'utf8').trimEnd().split('\n');
  const event = JSON.parse(lines[1]);
  event.data = { changed: true };
  lines[1] = JSON.stringify(event);
  fs.writeFileSync(journalPath, `${lines.join('\n')}\n`);
  assert.throws(
    () => openExecutionJournal({ reportDir: tamperedReport, executionClaim: tamperedClaim }),
    (error) => error.code === 'EXECUTION_JOURNAL_INVALID',
  );

  const truncatedReport = reportDir();
  const truncatedClaim = claim(truncatedReport);
  const truncatedJournal = createExecutionJournal({
    reportDir: truncatedReport,
    executionClaim: truncatedClaim,
    snapshot: snapshot(),
  });
  fs.appendFileSync(truncatedJournal.path, '{"schemaVersion":1');
  assert.throws(
    () => openExecutionJournal({ reportDir: truncatedReport, executionClaim: truncatedClaim }),
    (error) => error.code === 'EXECUTION_JOURNAL_TRUNCATED',
  );
});

test('journal 不接受不同 execution claim 且不包含运行时秘密值', () => {
  const report = reportDir();
  const executionClaim = claim(report);
  const journal = createExecutionJournal({ reportDir: report, executionClaim, snapshot: snapshot() });
  const otherClaim = { ...executionClaim, caseId: 'TC-OTHER-001' };
  assert.throws(
    () => openExecutionJournal({ reportDir: report, executionClaim: otherClaim }),
    (error) => error.code === 'EXECUTION_JOURNAL_CLAIM_MISMATCH',
  );
  assert.doesNotMatch(fs.readFileSync(journal.path, 'utf8'), /4111111111111111|Bearer|token=/i);
});
