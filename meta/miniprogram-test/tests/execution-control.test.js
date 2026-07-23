const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const skillRoot = require('./skill-root');

const {
  DEFAULT_EXECUTION_CONTROL,
  authorizeExecutionControl,
  normalizeExecutionControl,
} = require(path.join(skillRoot, 'scripts/runtime/execution-control'));

const dedicatedIdentity = {
  source: 'dedicated-test-identity',
  required: true,
};

const unattendedControl = {
  supervision: 'unattended',
  identityPolicy: 'dedicated-test-identity',
  dataPolicy: 'dedicated-test-data',
  concurrencyPolicy: 'external-exclusive-lease',
  leaseEnv: 'MINIPROGRAM_TEST_EXCLUSIVE_LEASE',
};

function unattendedCase(overrides = {}) {
  return {
    identity: dedicatedIdentity,
    executionControl: unattendedControl,
    testData: {
      businessValue: {
        env: 'MINIPROGRAM_TEST_BUSINESS_VALUE',
        sensitive: true,
        description: '专用测试数据',
      },
    },
    ...overrides,
  };
}

test('缺省执行控制保持人工监督和当前会话兼容', () => {
  assert.deepEqual(normalizeExecutionControl(undefined), DEFAULT_EXECUTION_CONTROL);
});

test('无人值守只接受专用身份、专用数据和外部独占租约组合', () => {
  assert.throws(
    () => normalizeExecutionControl({
      ...unattendedControl,
      identityPolicy: 'current-session-allowed',
    }, {
      identity: { source: 'current-devtools-session', required: true },
    }),
    (error) => error.code === 'UNATTENDED_POLICY_INVALID',
  );
  assert.throws(
    () => normalizeExecutionControl({
      ...unattendedControl,
      dataPolicy: 'user-approved',
    }, { identity: dedicatedIdentity }),
    (error) => error.code === 'UNATTENDED_POLICY_INVALID',
  );
  assert.throws(
    () => normalizeExecutionControl({
      ...unattendedControl,
      concurrencyPolicy: 'human-serialized',
      leaseEnv: null,
    }, { identity: dedicatedIdentity }),
    (error) => error.code === 'UNATTENDED_POLICY_INVALID',
  );
});

test('无人值守测试数据只允许有效环境变量描述符', () => {
  assert.throws(
    () => normalizeExecutionControl(unattendedControl, {
      identity: dedicatedIdentity,
      testData: { businessValue: { value: 'raw-secret' } },
    }),
    (error) => error.code === 'UNATTENDED_POLICY_INVALID',
  );
  assert.throws(
    () => normalizeExecutionControl(unattendedControl, {
      identity: dedicatedIdentity,
      testData: { businessValue: { env: 'HOME' } },
    }),
    (error) => error.code === 'UNATTENDED_POLICY_INVALID',
  );
  assert.throws(
    () => normalizeExecutionControl({
      ...unattendedControl,
      leaseEnv: 'PATH',
    }, {
      identity: dedicatedIdentity,
    }),
    (error) => error.code === 'EXECUTION_CONTROL_INVALID',
  );
});

test('无人值守运行缺少显式批准或摘要绑定时在租约检查前阻断', () => {
  assert.throws(
    () => authorizeExecutionControl(unattendedCase(), {
      contractDigest: 'sha256:prepared',
      approvedPlanDigest: 'sha256:prepared',
      environment: { MINIPROGRAM_TEST_EXCLUSIVE_LEASE: 'lease-secret' },
    }),
    (error) => error.code === 'UNATTENDED_APPROVAL_REQUIRED',
  );
  assert.throws(
    () => authorizeExecutionControl(unattendedCase(), {
      approveUnattended: true,
      contractDigest: 'sha256:prepared',
      environment: { MINIPROGRAM_TEST_EXCLUSIVE_LEASE: 'lease-secret' },
    }),
    (error) => error.code === 'UNATTENDED_PLAN_DIGEST_REQUIRED',
  );
  assert.throws(
    () => authorizeExecutionControl(unattendedCase(), {
      approveUnattended: true,
      contractDigest: 'sha256:prepared',
      approvedPlanDigest: 'sha256:different',
      environment: { MINIPROGRAM_TEST_EXCLUSIVE_LEASE: 'lease-secret' },
    }),
    (error) => error.code === 'UNATTENDED_PLAN_DIGEST_MISMATCH',
  );
});

test('无人值守运行缺少外部租约证据时失败关闭', () => {
  assert.throws(
    () => authorizeExecutionControl(unattendedCase(), {
      approveUnattended: true,
      contractDigest: 'sha256:prepared',
      approvedPlanDigest: 'sha256:prepared',
      environment: {},
    }),
    (error) => error.code === 'UNATTENDED_LEASE_REQUIRED',
  );
});

test('无人值守授权结果只保留策略和租约存在性', () => {
  const authorized = authorizeExecutionControl(unattendedCase(), {
    approveUnattended: true,
    contractDigest: 'sha256:prepared',
    approvedPlanDigest: 'sha256:prepared',
    environment: { MINIPROGRAM_TEST_EXCLUSIVE_LEASE: 'lease-secret-value' },
  });

  assert.deepEqual(authorized.summary, {
    supervision: 'unattended',
    identityPolicy: 'dedicated-test-identity',
    dataPolicy: 'dedicated-test-data',
    concurrencyPolicy: 'external-exclusive-lease',
    approvalBound: true,
    leaseEvidencePresent: true,
  });
  assert.doesNotMatch(JSON.stringify(authorized.summary), /lease-secret-value/);
});
