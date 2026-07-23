const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const skillRoot = require('./skill-root');

const {
  publishTerminalArtifacts,
  recoverPendingTerminalArtifacts,
} = require(path.join(skillRoot, 'scripts/runtime/terminal-artifacts'));

function reportDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'miniprogram-terminal-'));
}

function journal() {
  const events = [];
  let counter = 0;
  return {
    events,
    digest: 'sha256:initial',
    record(type, data) {
      counter += 1;
      const event = { sequence: counter, type, data };
      events.push(event);
      this.digest = `sha256:event-${counter}`;
      return event;
    },
  };
}

function result() {
  return { schemaVersion: 1, caseId: 'TC-TERMINAL-001', executionStatus: 'passed' };
}

test('终结产物以 result.json 最后发布且不可覆盖', () => {
  const report = reportDir();
  const executionJournal = journal();
  const published = publishTerminalArtifacts({
    reportDir: report,
    result: result(),
    markdown: '# report\n',
    html: '<html>report</html>\n',
    journal: executionJournal,
  });
  assert.equal(published.caseId, 'TC-TERMINAL-001');
  assert.deepEqual(
    fs.readdirSync(report).filter((name) => !name.startsWith('.')).sort(),
    ['report.html', 'report.md', 'result.json'],
  );
  assert.equal(executionJournal.events.at(-1).type, 'terminal-published');
  assert.throws(
    () => publishTerminalArtifacts({
      reportDir: report,
      result: result(),
      markdown: '# report\n',
      html: '<html>report</html>\n',
      journal: executionJournal,
    }),
    (error) => error.code === 'RUN_ARTIFACT_ALREADY_EXISTS',
  );
});

test('发布中断后可从摘要绑定的暂存文件完成原终结结果', () => {
  const report = reportDir();
  const executionJournal = journal();
  const originalRename = fs.renameSync;
  let interrupted = false;
  fs.renameSync = (...args) => {
    if (!interrupted) {
      interrupted = true;
      const error = new Error('simulated interruption');
      error.code = 'SIMULATED_INTERRUPTION';
      throw error;
    }
    return originalRename(...args);
  };
  try {
    assert.throws(
      () => publishTerminalArtifacts({
        reportDir: report,
        result: result(),
        markdown: '# report\n',
        html: '<html>report</html>\n',
        journal: executionJournal,
      }),
      (error) => error.code === 'SIMULATED_INTERRUPTION',
    );
  } finally {
    fs.renameSync = originalRename;
  }

  const recovered = recoverPendingTerminalArtifacts({ reportDir: report, journal: executionJournal });
  assert.equal(recovered.caseId, 'TC-TERMINAL-001');
  assert.ok(fs.existsSync(path.join(report, 'result.json')));
  assert.equal(executionJournal.events.at(-1).data.recoveredPendingBundle, true);
});
