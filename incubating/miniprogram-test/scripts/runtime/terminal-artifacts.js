const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const TERMINAL_NAMES = ['report.md', 'report.html', 'result.json'];

function terminalError(code, message) {
  const error = new Error(message);
  error.code = code;
  error.category = 'artifact-integrity';
  return error;
}

function sha256Text(value) {
  return `sha256:${crypto.createHash('sha256').update(value, 'utf8').digest('hex')}`;
}

function sha256File(filePath) {
  return `sha256:${crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')}`;
}

function bundleContents(result, markdown, html) {
  return {
    'report.md': markdown,
    'report.html': html,
    'result.json': `${JSON.stringify(result, null, 2)}\n`,
  };
}

function buildManifest(contents) {
  const resultDigest = sha256Text(contents['result.json']);
  const id = resultDigest.slice('sha256:'.length, 'sha256:'.length + 16);
  const files = Object.fromEntries(TERMINAL_NAMES.map((name) => [name, {
    digest: sha256Text(contents[name]),
    stagedName: `.terminal-${id}-${name}.pending`,
  }]));
  return { schemaVersion: 1, id, resultDigest, files };
}

function writeDurableFile(target, content) {
  const descriptor = fs.openSync(target, 'wx', 0o600);
  try {
    const buffer = Buffer.from(content, 'utf8');
    let offset = 0;
    while (offset < buffer.length) {
      offset += fs.writeSync(descriptor, buffer, offset, buffer.length - offset);
    }
    fs.fsyncSync(descriptor);
  } finally {
    fs.closeSync(descriptor);
  }
}

function assertNoTerminalArtifacts(reportDir) {
  const existing = TERMINAL_NAMES.filter((name) => fs.existsSync(path.join(reportDir, name)));
  if (existing.length > 0) {
    throw terminalError(
      'RUN_ARTIFACT_ALREADY_EXISTS',
      `报告产物已经存在，拒绝覆盖：${existing.join('、')}`,
    );
  }
}

function validateManifest(manifest) {
  if (
    !manifest
    || manifest.schemaVersion !== 1
    || typeof manifest.id !== 'string'
    || !/^[a-f0-9]{16}$/.test(manifest.id)
    || typeof manifest.resultDigest !== 'string'
    || !manifest.files
  ) {
    throw terminalError('TERMINAL_ARTIFACT_INTEGRITY_INVALID', '终结产物 manifest 无效');
  }
  for (const name of TERMINAL_NAMES) {
    const item = manifest.files[name];
    if (
      !item
      || typeof item.digest !== 'string'
      || typeof item.stagedName !== 'string'
      || path.basename(item.stagedName) !== item.stagedName
      || !item.stagedName.startsWith(`.terminal-${manifest.id}-`)
    ) {
      throw terminalError('TERMINAL_ARTIFACT_INTEGRITY_INVALID', `终结产物 manifest 缺少 ${name}`);
    }
  }
}

function publishStagedBundle(reportDir, manifest) {
  validateManifest(manifest);
  for (const name of TERMINAL_NAMES) {
    const target = path.join(reportDir, name);
    const staged = path.join(reportDir, manifest.files[name].stagedName);
    if (fs.existsSync(target)) {
      if (sha256File(target) !== manifest.files[name].digest) {
        throw terminalError('TERMINAL_ARTIFACT_INTEGRITY_INVALID', `现有终结产物摘要不匹配：${name}`);
      }
      continue;
    }
    if (!fs.existsSync(staged) || sha256File(staged) !== manifest.files[name].digest) {
      throw terminalError('TERMINAL_ARTIFACT_INTEGRITY_INVALID', `暂存终结产物缺失或摘要不匹配：${name}`);
    }
    fs.renameSync(staged, target);
  }
  return JSON.parse(fs.readFileSync(path.join(reportDir, 'result.json'), 'utf8'));
}

function publishTerminalArtifacts({ reportDir, result, markdown, html, journal }) {
  fs.mkdirSync(reportDir, { recursive: true, mode: 0o700 });
  assertNoTerminalArtifacts(reportDir);
  const contents = bundleContents(result, markdown, html);
  const manifest = buildManifest(contents);
  journal.record('terminal-publishing', { manifest });
  for (const name of TERMINAL_NAMES) {
    const staged = path.join(reportDir, manifest.files[name].stagedName);
    writeDurableFile(staged, contents[name]);
  }
  const published = publishStagedBundle(reportDir, manifest);
  journal.record('terminal-published', {
    resultDigest: manifest.resultDigest,
    journalDigestBeforePublication: journal.digest,
  });
  return published;
}

function recoverPendingTerminalArtifacts({ reportDir, journal }) {
  const publishing = [...journal.events].reverse().find((event) => event.type === 'terminal-publishing');
  const published = [...journal.events].reverse().find((event) => event.type === 'terminal-published');
  if (!publishing || published && published.sequence > publishing.sequence) return null;
  const manifest = publishing.data.manifest;
  validateManifest(manifest);
  const availability = TERMINAL_NAMES.map((name) => {
    const item = manifest.files[name];
    const target = path.join(reportDir, name);
    const staged = path.join(reportDir, item.stagedName);
    return {
      name,
      targetValid: fs.existsSync(target) && sha256File(target) === item.digest,
      stagedValid: fs.existsSync(staged) && sha256File(staged) === item.digest,
    };
  });
  if (!availability.every((item) => item.targetValid || item.stagedValid)) return null;
  const result = publishStagedBundle(reportDir, manifest);
  journal.record('terminal-published', {
    resultDigest: manifest.resultDigest,
    recoveredPendingBundle: true,
    journalDigestBeforePublication: journal.digest,
  });
  return result;
}

module.exports = {
  assertNoTerminalArtifacts,
  publishTerminalArtifacts,
  recoverPendingTerminalArtifacts,
};
