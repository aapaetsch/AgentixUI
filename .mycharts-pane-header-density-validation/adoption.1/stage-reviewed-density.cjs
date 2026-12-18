/* global __dirname, process, Buffer, fetch, AbortSignal, console */
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

// Auth-only continuation. This helper stages once and NEVER approves a release.
const root = fs.realpathSync(path.resolve(__dirname, '../..'));
const version = '0.1.0-beta.3-pane-header-density.2';
const stageTag = 'charts-market-stage-v' + version;
const sourceCommit = process.env.GITHUB_SHA;
const sha = (bytes, algorithm = 'sha256', encoding = 'hex') => crypto.createHash(algorithm).update(bytes).digest(encoding);
const expected = JSON.parse(fs.readFileSync(path.join(__dirname, 'release/receipt.json')));
const registry = 'https://registry.npmjs.org/';

function exact(file) {
  assert.equal(fs.realpathSync(file), file);
  assert(fs.lstatSync(file).isFile());
  return fs.readFileSync(file);
}
function verifyArchive(bytes) {
  assert.equal(bytes.length, expected.size);
  assert.equal(sha(bytes), 'c616853feba524a8fbed880fdf4140f602bcf9492d3e3c7f579df8b976fe2dd6');
  assert.equal('sha512-' + sha(bytes, 'sha512', 'base64'), expected.integrity);
}
function parseStage(raw) {
  const entry = raw.stageId ? raw : raw[expected.name] ?? (Array.isArray(raw) ? raw[0] : null);
  assert(entry && entry.name === expected.name && entry.version === version);
  assert(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(entry.stageId ?? ''));
  return entry.stageId;
}

async function main() {
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(process.env.GITHUB_REPOSITORY, 'aapaetsch/AgentixUI');
  assert.equal(process.env.GITHUB_REF_NAME, stageTag);
  assert.equal(process.version, 'v22.22.2', 'Pinned npm 12.2.0 requires the supported staging runtime');
  assert.equal(expected.name, 'aapaetsch-charts-market');
  assert.equal(expected.version, version);
  for(const ancestor of [expected.earningsBase,expected.densitySource]) cp.execFileSync('git',['merge-base','--is-ancestor',ancestor,'HEAD'],{cwd:root});
  for (const [file, digest] of Object.entries(expected.sourceHashes)) {
    assert(!file.includes('..') && !path.isAbsolute(file));
    assert.equal(sha(Buffer.from(exact(path.join(root, file)).toString('utf8').replaceAll('\r\n', '\n'))), digest, file);
  }
  const archive = path.join(root, '.icon-validation/artifacts', expected.filename);
  verifyArchive(exact(archive));
  const metadata = JSON.parse(cp.execFileSync('tar', ['-xOzf', archive, 'package/package.json'], {encoding: 'utf8'}));
  assert.equal(metadata.name, expected.name); assert.equal(metadata.version, version);
  assert.equal(metadata.publishConfig.tag, 'beta'); assert.equal(metadata.publishConfig.provenance, true);
  assert.equal(metadata.publishConfig.access, 'public');
  const present = await fetch(registry + expected.name + '/' + version, {signal: AbortSignal.timeout(30000)});
  assert.equal(present.status, 404, 'Public version must be absent; never overwrite a release');

  const current = await fetch(registry + expected.name, {signal: AbortSignal.timeout(30000)});
  assert(current.ok); const liveMetadata = await current.json();
  assert([expected.baseline.version,'0.1.0-beta.3-earnings-outcome.1'].includes(liveMetadata['dist-tags'].beta), 'Uncombined newer beta exists; reconcile before staging');

  const runnerTemp = fs.realpathSync(process.env.RUNNER_TEMP);
  const work = path.join(runnerTemp, 'npm-stage-pane-header-density.2');
  assert(!fs.existsSync(work)); fs.mkdirSync(work); assert.equal(fs.realpathSync(work), work);
  const cliResponse = await fetch(registry + 'npm/-/npm-12.2.0.tgz', {signal: AbortSignal.timeout(30000)});
  assert(cliResponse.ok); const cliBytes = Buffer.from(await cliResponse.arrayBuffer());
  assert.equal(cliBytes.length, 3054025);
  assert.equal(sha(cliBytes), '6666b48816b39b86c3febac7b51a4ee4de6c5ca589c382ad8004b6b113f86677');
  assert.equal('sha512-' + sha(cliBytes, 'sha512', 'base64'), 'sha512-ZsJjKpTnlmSXOLLXiU1xDCzC4Wlok4IwZmh/aw2KUuXytU7q6qMv/cUT7MoeSf95Slwuw/lRXYefGzGCspHPNQ==');
  const cliArchive = path.join(work, 'npm-12.2.0.tgz'); fs.writeFileSync(cliArchive, cliBytes);
  const members = cp.execFileSync('tar', ['-tzf', cliArchive], {encoding: 'utf8'}).trim().split(/\r?\n/);
  const verbose = cp.execFileSync('tar', ['-tvzf', cliArchive], {encoding: 'utf8'}).trim().split(/\r?\n/);
  assert.equal(members.length, verbose.length);
  for (let index = 0; index < members.length; index++) {
    const member = members[index];
    assert(member.startsWith('package/') && !/[\\:]/.test(member) && !member.split('/').includes('..'));
    if (/^[lh]/.test(verbose[index])) {
      const target = verbose[index].split(/ -> | link to /)[1]; assert(target && !path.isAbsolute(target));
      const resolved = verbose[index][0] === 'h' ? path.resolve(work, target) : path.resolve(work, path.dirname(member), target);
      assert(resolved.startsWith(path.join(work, 'package') + path.sep), 'Escaping CLI archive link');
    } else assert(/^[-d]/.test(verbose[index]));
  }
  cp.execFileSync('tar', ['-xzf', cliArchive, '-C', work]);
  const cli = path.join(work, 'package/bin/npm-cli.js');
  assert.equal(cp.execFileSync(process.execPath, [cli, '--version'], {encoding: 'utf8'}).trim(), '12.2.0');
  const evidence = path.join(__dirname, 'stage-evidence'); assert(!fs.existsSync(evidence));
  fs.mkdirSync(evidence); assert.equal(fs.realpathSync(evidence), evidence);
  const env = {...process.env, npm_config_cache: path.join(work, 'cache'), npm_config_update_notifier: 'false'};
  function npm(args, write = false) {
    try {
      return JSON.parse(cp.execFileSync(process.execPath, [cli, ...args, '--json', '--registry=' + registry], {
        cwd: evidence, env, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'],
      }));
    } catch (error) {
      // Do not expose credential material, raw server output or environment values.
      const code = /npm error code ([A-Z0-9_]+)/.exec(String(error.stderr ?? ''))?.[1] ?? 'CLI_FAILURE';
      throw new Error((write ? 'Single staging attempt failed; inspect existing stages before retrying: ' : 'Read-only stage verification failed: ') + code);
    }
  }
  const id = parseStage(npm(['stage', 'publish', archive, '--provenance', '--access', 'public', '--tag', 'beta', '--ignore-scripts'], true));
  fs.writeFileSync(path.join(evidence, 'stage-attempt.json'), JSON.stringify({stageId: id, name: expected.name, version, sourceCommit, stagingCommit: process.env.GITHUB_SHA, sha256: expected.sha256, published: false, approvalRequired: true, registryDownloadVerified: false}, null, 2) + '\n');
  console.log('Created stage ' + id + '; final approval remains blocked pending exact download verification.');
  const view = npm(['stage', 'view', id]);
  assert.equal(view.id, id); assert.equal(view.packageName, expected.name); assert.equal(view.version, version);
  assert.equal(view.tag, 'beta'); assert.equal(view.access, 'public'); assert.equal(view.shasum, expected.shasum);
  npm(['stage', 'download', id]);
  const downloadedName = expected.name + '-' + version + '-' + id + '.tgz';
  verifyArchive(exact(path.join(evidence, downloadedName)));
  const finalPublic = await fetch(registry + expected.name + '/' + version, {signal: AbortSignal.timeout(30000)});
  assert.equal(finalPublic.status, 404);
  const receipt = {name: expected.name, version, stageId: id, sourceCommit, stagingCommit: process.env.GITHUB_SHA,
    tag: stageTag, sha256: expected.sha256, integrity: expected.integrity, size: expected.size, status: view.status,
    registryDownloadMatches: true, published: false, approvalRequired: true,
    workflow: '.github/workflows/release.yml', runId: process.env.GITHUB_RUN_ID, runAttempt: process.env.GITHUB_RUN_ATTEMPT,
    cli: {version: '12.2.0', sha256: sha(cliBytes), integrity: 'sha512-' + sha(cliBytes, 'sha512', 'base64')}};
  fs.writeFileSync(path.join(evidence, 'stage-receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt, null, 2));
}

module.exports = {verifyArchive, parseStage};
if (require.main === module) main().catch(error => {console.error(error.message); process.exitCode = 1;});
