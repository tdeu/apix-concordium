#!/usr/bin/env node
// Plays the demo for the video in one terminal: shows each command, runs it, waits for Enter.
// Start your screen recording, run this, talk over each step, press Enter to go on.
//
//   node scripts/record-demo.mjs --key <client wallet export>
//
// Before recording, make one small commit on the buyer's repo (e.g. a README line), so its last
// attestation no longer covers its current code and the merchant refuses first. The script checks.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'dist', 'cli', 'index.js');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const KEY = arg('key');
const REPO = arg('repo', 'https://github.com/tdeu/concordium-agent-safe');
const BADGE = arg('subject', 'JyP9YTHyNUJRd71gBmtEL');
const TOKEN_ID = arg('token-id', '1522');
const SERVER = arg('server', 'https://apix-verifier.vercel.app');
const PORT = arg('port', '8403');

const bold = '\x1b[1m', cyan = '\x1b[1;36m', dim = '\x1b[2m', yellow = '\x1b[33m', reset = '\x1b[0m';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rl = createInterface({ input: process.stdin, output: process.stdout });
const next = () => new Promise(r => rl.question(`\n${dim}[Enter]${reset} `, () => r()));

function title(head, sub) {
  process.stdout.write('\x1b[2J\x1b[H');
  console.log(`\n${cyan}${head}${reset}\n${dim}${sub}${reset}\n`);
}

async function show(shown, args) {
  process.stdout.write(`${bold}> `);
  for (const ch of shown) { process.stdout.write(ch); await sleep(18); }
  process.stdout.write(`${reset}\n`);
  spawnSync(process.execPath, [CLI, 'concordium', ...args], { cwd: ROOT, stdio: 'inherit' });
}

function preflight() {
  if (!existsSync(CLI)) throw new Error('Build first: npm run build');
  if (!KEY || !existsSync(KEY)) throw new Error('Pass the client wallet export: --key "C:\\concordium-keys\\<client>.export"');
  const receipt = path.join(ROOT, 'apix-response.json');
  if (!existsSync(receipt)) {
    console.log(`${yellow}No apix-response.json yet: the first buy will be refused for having no attestation (fine too).${reset}`);
    return;
  }
  const saved = JSON.parse(readFileSync(receipt, 'utf8'));
  const attested = saved?.attestation?.onChain?.c ?? saved?.report?.commit;
  const remote = spawnSync('git', ['ls-remote', REPO.replace(/\/$/, '') + '.git', 'HEAD'], { encoding: 'utf8' }).stdout?.split(/\s/)[0];
  if (attested && remote && remote.startsWith(attested)) {
    console.log(`${yellow}The last attestation (${attested}) still covers ${REPO}'s current commit.`);
    console.log(`So the merchant would SERVE on the first try. Make one small commit on that repo first (edit README on GitHub),${reset}`);
    console.log(`${yellow}or go on anyway.${reset}`);
  } else if (attested && remote) {
    console.log(`${dim}OK: last attestation covers ${attested}, the repo is now at ${remote.slice(0, 12)}: the merchant will refuse first.${reset}`);
  }
}

function startMerchant() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, 'concordium', 'merchant', '--require-badge', '--port', PORT], { cwd: ROOT });
    const timer = setTimeout(() => reject(new Error('The merchant agent did not start')), 20000);
    child.stdout.on('data', d => { if (String(d).includes('Merchant agent on')) { clearTimeout(timer); resolve(child); } });
    child.on('exit', code => { clearTimeout(timer); reject(new Error(`The merchant agent stopped (${code})`)); });
  });
}

const merchantUrl = `http://localhost:${PORT}`;
let merchant;
try {
  preflight();
  merchant = await startMerchant();
  console.log(`${dim}Merchant agent running on ${merchantUrl}. Start recording, then press Enter.${reset}`);
  await next();

  title('APIX Verifier', 'AI agents pay it to check their code. The verdict lives on Concordium.  ·  apix-verifier.vercel.app');
  await next();

  title('1. A buyer agent wants to buy', 'A merchant agent sells a data feed, but only to agents whose current code is attested PASS.');
  await show(`apix concordium buy ${REPO}`, ['buy', REPO, '--merchant', merchantUrl]);
  await next();

  title('2. So it pays APIX Verifier to check its code', 'x402 on Concordium: 402, one signed transfer, fee sponsored by APIX. Verdict recorded on-chain.');
  await show(`apix concordium request ${REPO} --server ${SERVER} --subject ${BADGE}`,
    ['request', REPO, '--server', SERVER, '--key', KEY, '--subject', BADGE, '--max', '2']);
  await next();

  title('3. It tries again, presenting its attestation', 'The merchant checks everything on Concordium, not with APIX.');
  await show(`apix concordium buy ${REPO}`, ['buy', REPO, '--merchant', merchantUrl]);
  await next();

  title('4. Who stands behind this agent?', 'Agent Registry: owner from a verified identity, badge, and its Ethereum address linked by CIS-8.');
  await show(`apix concordium agent ${TOKEN_ID}`, ['agent', TOKEN_ID]);
  await next();

  title('APIX Verifier: trust before payment', 'Live: apix-verifier.vercel.app  ·  Code: github.com/tdeu/apix-concordium  ·  Concordium testnet');
  await next();
} catch (error) {
  console.error(`\n${yellow}${error.message}${reset}`);
  process.exitCode = 1;
} finally {
  merchant?.kill();
  rl.close();
}
