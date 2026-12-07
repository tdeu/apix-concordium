// src/concordium/trust.ts
// The trust decision an agent makes before dealing with another: is that agent's current code attested PASS
// by an attester it trusts, and who stands behind it? Everything is read from the chain; the verifier
// service is only asked where the attestation is.
import { NetworkConfig } from './config';
import { readAttestation } from './attest';
import { ccdExplorerTx } from './payment';
import { latestCommit, parseGithubUrl } from './github-source';
import { checkBadge } from './registry';
import { callTool } from './mcp';
import { addressFromPublicKey } from './evm';

export interface TrustCheck {
  ok: boolean;
  message: string;
}

export interface TrustResult {
  allow: boolean;
  repo: string;
  commit: string;
  checks: TrustCheck[];
  /** First failed check, when denied. */
  reason?: string;
  attestation?: { txHash: string; link: string; verdict: string; commit?: string };
  agent?: { badge: string; tokenId?: number; owner?: string; badgeValid: boolean; linkedAddress?: string; linkedChain?: string };
}

export interface TrustOptions {
  attester: string;
  verifier?: string;
  tx?: string;
  requireBadge?: boolean;
}

/** Who stands behind a badge: owner account, badge validity, and an Ethereum address linked through CIS-8. */
export async function agentBehindBadge(cfg: NetworkConfig, badge: string): Promise<NonNullable<TrustResult['agent']>> {
  const verdict = (await checkBadge(badge, cfg.network)) as { badge_valid?: boolean; token_id?: number } | null;
  const result: NonNullable<TrustResult['agent']> = { badge, badgeValid: verdict?.badge_valid === true, tokenId: verdict?.token_id };
  if (result.tokenId === undefined) return result;
  try {
    const agent = (await callTool('agent_of', { network: cfg.network, token_id: result.tokenId })) as Record<string, any> | null;
    result.owner = agent?.owner ?? agent?.agent?.owner;
    const ref = agent?.external_reference ?? agent?.agent?.external_reference;
    const key = ref?.key;
    if (key?.public_key_hex && /secp256k1/.test(key.key_type ?? '') && /^eip155:/.test(key.namespace ?? '')) {
      result.linkedAddress = addressFromPublicKey(key.public_key_hex);
      result.linkedChain = key.namespace;
    }
  } catch {
    // identity details are extra information; the badge verdict above is what the decision uses
  }
  return result;
}

export async function trustCheck(cfg: NetworkConfig, repoUrl: string, options: TrustOptions): Promise<TrustResult> {
  const repo = parseGithubUrl(repoUrl);
  const checks: TrustCheck[] = [];
  const ok = (message: string) => checks.push({ ok: true, message });
  const bad = (message: string) => checks.push({ ok: false, message });
  const current = await latestCommit(repo);
  const result: TrustResult = { allow: false, repo: repo.url + (repo.ref ? '@' + repo.ref : ''), commit: current, checks };

  let tx = options.tx;
  if (!tx && options.verifier) {
    const res = await fetch(`${options.verifier.replace(/\/$/, '')}/attestations?app=${encodeURIComponent(repo.url)}`);
    if (!res.ok) throw new Error(`The verifier answered HTTP ${res.status}`);
    const list = ((await res.json()) as { attestations: Array<{ txHash: string; commit?: string; ref?: string }> }).attestations.filter(
      e => (e.ref ?? undefined) === (repo.ref ?? undefined)
    );
    tx = (list.find(e => e.commit && current.startsWith(e.commit)) ?? list[0])?.txHash;
  }
  if (!tx) {
    bad('no APIX attestation found for this code');
  } else {
    const found = await readAttestation(cfg, tx);
    const a = found.attestation;
    result.attestation = { txHash: tx, link: ccdExplorerTx(cfg, tx), verdict: a.v, commit: a.c };
    found.attester === options.attester
      ? ok(`signed on-chain by the trusted attester ${options.attester.slice(0, 8)}…`)
      : bad(`signed by ${found.attester}, not by the trusted attester`);
    a.app.startsWith(repo.url) ? ok('attestation is about this repo') : bad(`attestation is about ${a.app}, not ${repo.url}`);
    if (!a.c) bad('attestation does not record a commit');
    else if (current.startsWith(a.c)) ok(`attested commit ${a.c} is the current code`);
    else bad(`code changed since the attestation (attested ${a.c}, current ${current.slice(0, 12)})`);
    a.v === 'pass' ? ok('verdict PASS') : bad(`verdict ${a.v.toUpperCase()}`);
    if (a.s) {
      result.agent = await agentBehindBadge(cfg, a.s);
      result.agent.badgeValid
        ? ok(`agent badge ${a.s} is a valid Verified by Concordium badge: a verified human stands behind it`)
        : bad(`agent badge ${a.s} is not valid`);
    } else if (options.requireBadge) {
      bad('no agent badge recorded in the attestation');
    }
  }
  const failed = checks.find(c => !c.ok);
  result.allow = !failed;
  result.reason = failed?.message;
  return result;
}
