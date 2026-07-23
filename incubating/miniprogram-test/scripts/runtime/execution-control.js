const SUPERVISIONS = new Set(['supervised', 'unattended']);
const IDENTITY_POLICIES = new Set(['current-session-allowed', 'dedicated-test-identity']);
const DATA_POLICIES = new Set(['user-approved', 'dedicated-test-data']);
const CONCURRENCY_POLICIES = new Set(['human-serialized', 'external-exclusive-lease']);
const CONTROL_KEYS = new Set([
  'concurrencyPolicy',
  'dataPolicy',
  'identityPolicy',
  'leaseEnv',
  'supervision',
]);
const TEST_ENV_NAME_PATTERN = /^MINIPROGRAM_TEST_[A-Z0-9_]{1,100}$/;
const LEASE_ENV_NAME_PATTERN = /^MINIPROGRAM_TEST_[A-Z0-9_]*LEASE[A-Z0-9_]*$/;

const DEFAULT_EXECUTION_CONTROL = Object.freeze({
  supervision: 'supervised',
  identityPolicy: 'current-session-allowed',
  dataPolicy: 'user-approved',
  concurrencyPolicy: 'human-serialized',
  leaseEnv: null,
});

function executionControlError(code, message) {
  const error = new Error(message);
  error.code = code;
  error.category = 'authorization';
  return error;
}

function assertExactKeys(value) {
  const unknown = Object.keys(value).filter((key) => !CONTROL_KEYS.has(key));
  if (unknown.length > 0) {
    throw executionControlError(
      'EXECUTION_CONTROL_INVALID',
      `executionControl 包含不支持的字段：${unknown.join('、')}`,
    );
  }
}

function assertEnum(value, allowed, field) {
  if (!allowed.has(value)) {
    throw executionControlError('EXECUTION_CONTROL_INVALID', `${field} 无效`);
  }
}

function assertDedicatedIdentity(identity, code) {
  if (
    !identity
    || identity.source !== 'dedicated-test-identity'
    || identity.required !== true
  ) {
    throw executionControlError(
      code,
      '专用测试身份策略要求 identity.source 为 dedicated-test-identity 且 identity.required 为 true',
    );
  }
}

function assertUnattendedTestData(testData) {
  for (const [key, descriptor] of Object.entries(testData || {})) {
    if (
      !descriptor
      || typeof descriptor !== 'object'
      || Array.isArray(descriptor)
      || typeof descriptor.env !== 'string'
      || !TEST_ENV_NAME_PATTERN.test(descriptor.env)
    ) {
      throw executionControlError(
        'UNATTENDED_POLICY_INVALID',
        `无人值守测试数据 ${key} 必须只通过有效环境变量描述符注入`,
      );
    }
  }
}

function normalizeExecutionControl(value, { identity, testData } = {}) {
  if (value === undefined) return { ...DEFAULT_EXECUTION_CONTROL };
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw executionControlError('EXECUTION_CONTROL_INVALID', 'executionControl 必须是对象');
  }
  assertExactKeys(value);
  assertEnum(value.supervision, SUPERVISIONS, 'executionControl.supervision');
  assertEnum(value.identityPolicy, IDENTITY_POLICIES, 'executionControl.identityPolicy');
  assertEnum(value.dataPolicy, DATA_POLICIES, 'executionControl.dataPolicy');
  assertEnum(value.concurrencyPolicy, CONCURRENCY_POLICIES, 'executionControl.concurrencyPolicy');

  let leaseEnv = null;
  if (value.concurrencyPolicy === 'external-exclusive-lease') {
    if (typeof value.leaseEnv !== 'string' || !LEASE_ENV_NAME_PATTERN.test(value.leaseEnv)) {
      throw executionControlError(
        'EXECUTION_CONTROL_INVALID',
        'external-exclusive-lease 必须声明包含 LEASE 的 MINIPROGRAM_TEST_ 专用环境变量',
      );
    }
    leaseEnv = value.leaseEnv;
  } else if (value.leaseEnv !== undefined && value.leaseEnv !== null) {
    throw executionControlError(
      'EXECUTION_CONTROL_INVALID',
      'human-serialized 不得声明 executionControl.leaseEnv',
    );
  }

  const normalized = {
    supervision: value.supervision,
    identityPolicy: value.identityPolicy,
    dataPolicy: value.dataPolicy,
    concurrencyPolicy: value.concurrencyPolicy,
    leaseEnv,
  };

  if (normalized.identityPolicy === 'dedicated-test-identity') {
    assertDedicatedIdentity(
      identity,
      normalized.supervision === 'unattended'
        ? 'UNATTENDED_POLICY_INVALID'
        : 'EXECUTION_CONTROL_INVALID',
    );
  }

  if (normalized.supervision === 'unattended') {
    if (
      normalized.identityPolicy !== 'dedicated-test-identity'
      || normalized.dataPolicy !== 'dedicated-test-data'
      || normalized.concurrencyPolicy !== 'external-exclusive-lease'
    ) {
      throw executionControlError(
        'UNATTENDED_POLICY_INVALID',
        '无人值守执行必须使用专用测试身份、专用测试数据和外部独占租约',
      );
    }
    assertDedicatedIdentity(identity, 'UNATTENDED_POLICY_INVALID');
    assertUnattendedTestData(testData);
  }

  return normalized;
}

function publicExecutionControl(control, {
  approvalBound = false,
  leaseEvidencePresent = false,
} = {}) {
  return {
    supervision: control.supervision,
    identityPolicy: control.identityPolicy,
    dataPolicy: control.dataPolicy,
    concurrencyPolicy: control.concurrencyPolicy,
    approvalBound,
    leaseEvidencePresent,
  };
}

function authorizeExecutionControl(testCase, {
  approveUnattended = false,
  approvedPlanDigest,
  contractDigest,
  environment = process.env,
} = {}) {
  const control = normalizeExecutionControl(testCase.executionControl, {
    identity: testCase.identity,
    testData: testCase.testData,
  });
  const unattended = control.supervision === 'unattended';
  if (unattended && approveUnattended !== true) {
    throw executionControlError(
      'UNATTENDED_APPROVAL_REQUIRED',
      '无人值守执行必须显式提供 --approve-unattended',
    );
  }
  if (unattended && (typeof approvedPlanDigest !== 'string' || approvedPlanDigest.length === 0)) {
    throw executionControlError(
      'UNATTENDED_PLAN_DIGEST_REQUIRED',
      '无人值守执行必须提供已批准的方案摘要',
    );
  }
  if (unattended && approvedPlanDigest !== contractDigest) {
    throw executionControlError(
      'UNATTENDED_PLAN_DIGEST_MISMATCH',
      '无人值守执行批准摘要与准备阶段执行契约不一致',
    );
  }

  let leaseEvidencePresent = false;
  if (control.concurrencyPolicy === 'external-exclusive-lease') {
    const leaseValue = environment && environment[control.leaseEnv];
    if (typeof leaseValue !== 'string' || leaseValue.trim() === '') {
      throw executionControlError(
        'UNATTENDED_LEASE_REQUIRED',
        `执行前必须通过 ${control.leaseEnv} 提供外部独占租约证据`,
      );
    }
    leaseEvidencePresent = true;
  }

  return {
    config: control,
    summary: publicExecutionControl(control, {
      approvalBound: unattended,
      leaseEvidencePresent,
    }),
  };
}

module.exports = {
  DEFAULT_EXECUTION_CONTROL,
  authorizeExecutionControl,
  normalizeExecutionControl,
  publicExecutionControl,
};
