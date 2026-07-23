const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
  DEFAULT_EXECUTION_CONTROL,
  publicExecutionControl,
} = require('./execution-control');

const JOURNAL_NAME = 'execution-journal.jsonl';
const MAX_JOURNAL_BYTES = 1024 * 1024;
const MAX_EVENT_DATA_BYTES = 64 * 1024;
const EVENT_TYPES = new Set([
  'execution-initialized',
  'adapter-starting',
  'adapter-started',
  'action-starting',
  'action-completed',
  'adapter-stopping',
  'adapter-stopped',
  'adapter-stop-failed',
  'commit-dispatching',
  'commit-returned',
  'commit-not-dispatched',
  'commit-outcome-unknown',
  'case-completed',
  'execution-failed',
  'terminal-publishing',
  'terminal-published',
]);
const CHECKPOINT_ACTIONS = new Set([
  'open',
  'tap',
  'tapByRuntimeData',
  'tapBySelectorPath',
  'arrangePageData',
  'fill',
  'fillBySelectorPath',
  'expectText',
  'expectVisible',
  'expectDiagnostic',
  'screenshot',
]);

function journalError(code, message) {
  const error = new Error(message);
  error.code = code;
  error.category = 'artifact-integrity';
  return error;
}

function digest(value) {
  return `sha256:${crypto.createHash('sha256').update(value, 'utf8').digest('hex')}`;
}

function eventPayload({ sequence, type, recordedAt, previousDigest, data }) {
  return {
    schemaVersion: 1,
    sequence,
    type,
    recordedAt,
    previousDigest,
    data,
  };
}

function eventDigest(payload) {
  return digest(JSON.stringify(payload));
}

function assertEvent(type, data) {
  if (!EVENT_TYPES.has(type)) {
    throw journalError('EXECUTION_JOURNAL_EVENT_INVALID', `不支持的执行 journal 事件：${type}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw journalError('EXECUTION_JOURNAL_EVENT_INVALID', '执行 journal 事件数据必须是对象');
  }
  if (type === 'action-starting' || type === 'action-completed') {
    const keys = Object.keys(data).sort();
    if (
      JSON.stringify(keys) !== JSON.stringify(['action', 'actionIndex'])
      || !Number.isInteger(data.actionIndex)
      || data.actionIndex < 1
      || !CHECKPOINT_ACTIONS.has(data.action)
    ) {
      throw journalError(
        'EXECUTION_JOURNAL_EVENT_INVALID',
        '普通动作 checkpoint 只允许正整数 actionIndex 和白名单 action',
      );
    }
  }
  const serialized = JSON.stringify(data);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_EVENT_DATA_BYTES) {
    throw journalError('EXECUTION_JOURNAL_EVENT_INVALID', '执行 journal 事件超过大小限制');
  }
}

function appendDurableLine(journalPath, line) {
  const descriptor = fs.openSync(journalPath, 'a', 0o600);
  try {
    let offset = 0;
    const buffer = Buffer.from(line, 'utf8');
    while (offset < buffer.length) {
      offset += fs.writeSync(descriptor, buffer, offset, buffer.length - offset);
    }
    fs.fsyncSync(descriptor);
  } finally {
    fs.closeSync(descriptor);
  }
}

function claimIdentity(claim) {
  return {
    caseId: claim.caseId,
    contractDigest: claim.contractDigest,
    skillVersion: claim.skillVersion,
    claimedAt: claim.claimedAt,
  };
}

function createJournalSnapshot({
  testCase,
  evidenceLevels,
  contractDigest,
  approvedPlanDigest,
  approvalBound = false,
  executionControl = publicExecutionControl(DEFAULT_EXECUTION_CONTROL),
  runtime,
  startedAt,
}) {
  return {
    case: {
      mode: testCase.mode,
      inputSource: testCase.inputSource || 'provided-spec',
      evidenceLevels,
      screenshotPolicy: testCase.screenshotPolicy || 'safe-only',
      cleanupPolicy: testCase.cleanupPolicy || 'not-specified',
      identityRequired: testCase.identity && testCase.identity.required === true,
      executionControl,
      stateChangeCount: (testCase.stateChanges || []).length,
      arrangementIds: (testCase.arrangements || []).map((item) => item.arrangementId),
      commitIds: (testCase.commits || []).map((item) => item.commitId),
      verificationLayers: (testCase.verificationLayers || []).map((item) => ({
        layer: item.layer,
        status: item.status,
      })),
      submissionPolicy: testCase.submissionPolicy ? {
        uiAttempts: testCase.submissionPolicy.uiAttempts,
        clientReplayRisk: testCase.submissionPolicy.clientReplayRisk,
        networkAttemptsObservable: testCase.submissionPolicy.networkAttemptsObservable,
        reason: '恢复快照只保留提交策略枚举，不保留原业务描述',
      } : null,
    },
    contract: {
      preparedDigest: contractDigest,
      actualDigest: contractDigest,
      approvedDigest: approvalBound ? approvedPlanDigest : null,
      approvalBound,
    },
    runtime,
    startedAt,
  };
}

function interruptedPhase(events) {
  const last = events.at(-1);
  if (!last) return 'after-claim';
  if (last.type.startsWith('commit-')) return 'commit';
  if (last.type.startsWith('action-')) return 'action';
  if (last.type.startsWith('adapter-')) return 'adapter';
  if (last.type.startsWith('terminal-')) return 'terminal-publication';
  if (last.type === 'case-completed') return 'after-case';
  return 'execution';
}

function recoveredCommits(snapshot, events) {
  const latestByCommit = new Map();
  for (const event of events) {
    if (event.type.startsWith('commit-') && typeof event.data.commitId === 'string') {
      latestByCommit.set(event.data.commitId, event.type);
    }
  }
  return (snapshot.case.commitIds || []).map((commitId) => {
    const latest = latestByCommit.get(commitId);
    const possiblyDispatched = ['commit-dispatching', 'commit-returned', 'commit-outcome-unknown'].includes(latest);
    return {
      commitId,
      target: '[not-recovered]',
      status: possiblyDispatched ? 'unknown' : 'not-attempted',
      uiAttempts: possiblyDispatched ? 1 : 0,
      startedAt: null,
      finishedAt: null,
    };
  });
}

function createInterruptedResult({ executionClaim, journal }) {
  const snapshot = journal.snapshot;
  const events = journal.events;
  const commits = recoveredCommits(snapshot, events);
  const unknownBusinessOutcome = commits.some((item) => item.status === 'unknown');
  const phase = interruptedPhase(events);
  const lastEvent = events.at(-1);
  const lastAction = lastEvent && lastEvent.type.startsWith('action-')
    ? {
      actionIndex: lastEvent.data.actionIndex,
      action: lastEvent.data.action,
      status: lastEvent.type === 'action-completed' ? 'completed' : 'started',
    }
    : null;
  const verificationLayers = (snapshot.case.verificationLayers || []).map((item) => (
    item.status === 'not-applicable'
      ? { layer: item.layer, expected: '原计划不适用', status: 'not-applicable' }
      : {
        layer: item.layer,
        expected: '原计划证据未在终结结果中恢复',
        status: 'not-verified',
        reason: '进程在生成正常结果前中断，journal 不能证明业务结果',
      }
  ));
  const businessOutcome = unknownBusinessOutcome ? 'unknown' : 'not-verified';
  const failure = {
    code: 'EXECUTION_INTERRUPTED',
    category: 'infrastructure',
    message: '执行在正常结果生成前中断；本终结结果仅依据 execution claim 和 journal，未恢复或重放原执行',
  };
  const executionControl = snapshot.case.executionControl
    || publicExecutionControl(DEFAULT_EXECUTION_CONTROL, {
      approvalBound: snapshot.contract.approvalBound === true,
    });
  journal.record('execution-failed', { code: failure.code, category: failure.category, phase });
  return {
    schemaVersion: 1,
    caseId: executionClaim.caseId,
    title: `中断终结：${executionClaim.caseId}`,
    objective: '为已经取得单次执行声明但未生成正常结果的执行建立不可覆盖终结记录',
    inputSource: snapshot.case.inputSource,
    mode: snapshot.case.mode,
    executionControl,
    status: unknownBusinessOutcome ? 'unknown' : 'failed',
    executionStatus: 'failed',
    businessOutcome,
    attempts: 1,
    retry: 'never',
    evidenceLevel: snapshot.case.evidenceLevels[0] || 'runtime-ui',
    evidenceLevels: snapshot.case.evidenceLevels,
    screenshotPolicy: snapshot.case.screenshotPolicy,
    cleanupPolicy: snapshot.case.cleanupPolicy,
    contract: snapshot.contract,
    executionClaim,
    executionJournal: {
      path: journal.relativePath,
      resultBoundaryDigest: journal.digest,
    },
    runtime: snapshot.runtime,
    identity: { source: 'not-recovered', required: snapshot.case.identityRequired },
    stateChanges: [],
    submissionPolicy: snapshot.case.submissionPolicy,
    arrangements: (snapshot.case.arrangementIds || []).map((arrangementId) => ({
      arrangementId,
      data: {},
      reason: '原页面准备细节未写入 journal',
      evidenceImpact: '中断终结不恢复页面状态',
      status: 'unknown',
    })),
    commits,
    sourceEvidence: [],
    verificationLayers,
    supplementalChecks: [],
    startedAt: snapshot.startedAt,
    finishedAt: new Date().toISOString(),
    evidence: [{
      kind: 'execution-journal',
      action: 'finalize-interrupted',
      target: journal.relativePath,
    }],
    screenshots: [],
    assertionFailures: [],
    assertionFailureTotal: 0,
    assertionFailuresTruncated: false,
    diagnosticAssertions: [],
    diagnostics: {
      capture: { console: false, exception: false, toastModal: false, notes: ['中断终结不恢复应用诊断'] },
      events: [],
    },
    failure,
    recovery: {
      kind: 'claim-journal-terminalization',
      phase,
      lastEventType: lastEvent ? lastEvent.type : 'none',
      ...(lastAction ? { lastAction } : {}),
      terminalizedAt: new Date().toISOString(),
      stateChangeCount: snapshot.case.stateChangeCount,
    },
  };
}

function validateClaimBinding(snapshot, claim) {
  const expected = claimIdentity(claim);
  if (JSON.stringify(snapshot.claim) !== JSON.stringify(expected)) {
    throw journalError(
      'EXECUTION_JOURNAL_CLAIM_MISMATCH',
      '执行 journal 与 execution-claim.json 不一致',
    );
  }
}

function parseJournal(journalPath, claim) {
  const stat = fs.statSync(journalPath);
  if (!stat.isFile() || stat.size === 0 || stat.size > MAX_JOURNAL_BYTES) {
    throw journalError('EXECUTION_JOURNAL_INVALID', '执行 journal 为空或超过大小限制');
  }
  const raw = fs.readFileSync(journalPath, 'utf8');
  const truncatedTail = !raw.endsWith('\n');
  const lines = raw.split('\n');
  if (truncatedTail) lines.pop();
  else lines.pop();
  if (lines.length === 0) {
    throw journalError('EXECUTION_JOURNAL_INVALID', '执行 journal 没有完整事件');
  }

  const events = [];
  let previousDigest = null;
  for (const [index, line] of lines.entries()) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      throw journalError('EXECUTION_JOURNAL_INVALID', `执行 journal 第 ${index + 1} 条事件不是有效 JSON`);
    }
    const expectedKeys = ['data', 'digest', 'previousDigest', 'recordedAt', 'schemaVersion', 'sequence', 'type'];
    if (
      !event
      || typeof event !== 'object'
      || Array.isArray(event)
      || JSON.stringify(Object.keys(event).sort()) !== JSON.stringify(expectedKeys)
      || event.schemaVersion !== 1
      || event.sequence !== index + 1
      || event.previousDigest !== previousDigest
      || typeof event.recordedAt !== 'string'
    ) {
      throw journalError('EXECUTION_JOURNAL_INVALID', `执行 journal 第 ${index + 1} 条事件结构或顺序无效`);
    }
    assertEvent(event.type, event.data);
    const payload = eventPayload(event);
    const calculated = eventDigest(payload);
    if (event.digest !== calculated) {
      throw journalError('EXECUTION_JOURNAL_INVALID', `执行 journal 第 ${index + 1} 条事件摘要不匹配`);
    }
    previousDigest = event.digest;
    events.push(event);
  }

  const initial = events[0];
  if (initial.type !== 'execution-initialized') {
    throw journalError('EXECUTION_JOURNAL_INVALID', '执行 journal 缺少初始化事件');
  }
  validateClaimBinding(initial.data, claim);
  return {
    events,
    lastDigest: previousDigest,
    truncatedTail,
    snapshot: initial.data,
  };
}

function createRecorder(journalPath, parsed) {
  let sequence = parsed.events.length;
  let previousDigest = parsed.lastDigest;
  return {
    path: journalPath,
    relativePath: JOURNAL_NAME,
    snapshot: parsed.snapshot,
    events: parsed.events,
    truncatedTail: parsed.truncatedTail,
    get digest() {
      return previousDigest;
    },
    record(type, data = {}) {
      assertEvent(type, data);
      const payload = eventPayload({
        sequence: sequence + 1,
        type,
        recordedAt: new Date().toISOString(),
        previousDigest,
        data,
      });
      const event = { ...payload, digest: eventDigest(payload) };
      appendDurableLine(journalPath, `${JSON.stringify(event)}\n`);
      sequence = event.sequence;
      previousDigest = event.digest;
      parsed.events.push(event);
      return event;
    },
  };
}

function createExecutionJournal({ reportDir, executionClaim, snapshot }) {
  fs.mkdirSync(reportDir, { recursive: true, mode: 0o700 });
  const journalPath = path.join(reportDir, JOURNAL_NAME);
  try {
    const descriptor = fs.openSync(journalPath, 'wx', 0o600);
    fs.closeSync(descriptor);
  } catch (cause) {
    if (cause && cause.code === 'EEXIST') {
      throw journalError('EXECUTION_JOURNAL_ALREADY_EXISTS', '执行 journal 已经存在，拒绝重新初始化');
    }
    throw cause;
  }
  const parsed = { events: [], lastDigest: null, truncatedTail: false, snapshot: null };
  const recorder = createRecorder(journalPath, parsed);
  recorder.record('execution-initialized', {
    claim: claimIdentity(executionClaim),
    ...snapshot,
  });
  parsed.snapshot = recorder.events[0].data;
  recorder.snapshot = parsed.snapshot;
  return recorder;
}

function openExecutionJournal({ reportDir, executionClaim }) {
  const journalPath = path.join(reportDir, JOURNAL_NAME);
  if (!fs.existsSync(journalPath)) {
    throw journalError(
      'EXECUTION_JOURNAL_REQUIRED',
      '当前执行声明没有可恢复 journal；旧执行不能猜测性终结',
    );
  }
  const parsed = parseJournal(journalPath, executionClaim);
  if (parsed.truncatedTail) {
    throw journalError('EXECUTION_JOURNAL_TRUNCATED', '执行 journal 尾部不完整，无法安全追加或终结');
  }
  return createRecorder(journalPath, parsed);
}

module.exports = {
  JOURNAL_NAME,
  createInterruptedResult,
  createExecutionJournal,
  createJournalSnapshot,
  openExecutionJournal,
};
