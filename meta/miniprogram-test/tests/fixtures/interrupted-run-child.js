const path = require('node:path');

const skillRoot = process.env.MINIPROGRAM_TEST_SKILL_ROOT;
const { runSession } = require(path.join(skillRoot, 'scripts/runtime/session'));

const [casePath, reportDir, contractDigest] = process.argv.slice(2);
let commitCount = 0;
const adapter = {
  kind: 'test-double',
  async start() {},
  async stop() {},
  async open() {},
  async commit() {
    commitCount += 1;
    if (process.send) process.send({ phase: 'commit-entered', commitCount });
    await new Promise(() => {});
  },
};

runSession({
  casePath,
  reportDir,
  adapter,
  approveStateChange: true,
  contractDigest,
  approvedPlanDigest: contractDigest,
}).catch((error) => {
  if (process.send) process.send({ phase: 'unexpected-error', code: error.code, message: error.message });
  process.exitCode = 1;
});
