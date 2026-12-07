// src/concordium/merchant.ts
// A merchant agent that only deals with agents whose code is attested PASS by an APIX attester it trusts.
// The buyer presents its receipt (the attestation transaction it got when it paid APIX Verifier); the merchant
// checks it on Concordium. No call to APIX is needed to decide.
//
// GET  /       what is sold and what the merchant requires
// POST /buy    {"repo": "https://github.com/owner/repo", "attestation": "<txHash>"}
//              200 {status: "served", ...} or 403 {status: "refused", reason, how_to_get_served}
import http from 'http';
import { NetworkConfig } from './config';
import { trustCheck } from './trust';

export interface MerchantOptions {
  cfg: NetworkConfig;
  attester: string;
  verifierUrl: string;
  item: string;
  requireBadge: boolean;
}

function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body, null, 2));
}

async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 64 * 1024) throw new Error('Body too large');
    chunks.push(chunk as Buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

export function createMerchantServer(options: MerchantOptions, log: (line: string) => void = console.log): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/') {
        return send(res, 200, {
          agent: 'APIX demo merchant',
          sells: options.item,
          requires: {
            attestation: `PASS by the APIX attester ${options.attester} on Concordium ${options.cfg.network}, for the buyer's current commit`,
            badge: options.requireBadge ? 'a valid Verified by Concordium badge named in the attestation' : 'optional',
          },
          buy: 'POST /buy {"repo":"https://github.com/owner/repo","attestation":"<txHash from APIX Verifier>"}',
        });
      }
      if (req.method === 'POST' && url.pathname === '/buy') {
        const body = await readJson(req);
        const repo = typeof body.repo === 'string' ? body.repo : '';
        const tx = typeof body.attestation === 'string' && /^[0-9a-fA-F]{64}$/.test(body.attestation) ? body.attestation : undefined;
        if (!repo) return send(res, 400, { error: 'Send {"repo": "...", "attestation": "<txHash>"}' });
        log(`buy request from ${repo}${tx ? ` with attestation ${tx.slice(0, 8)}…` : ' with no attestation'}`);
        const how = `Get verified: POST ${options.verifierUrl}/verify {"repo":"${repo}"}, pay over x402, then send the attestation txHash here.`;
        if (!tx) {
          log('  refused: no attestation presented');
          return send(res, 403, { status: 'refused', reason: 'no APIX attestation presented', how_to_get_served: how });
        }
        const r = await trustCheck(options.cfg, repo, { attester: options.attester, tx, requireBadge: options.requireBadge });
        if (!r.allow) {
          log(`  refused: ${r.reason}`);
          return send(res, 403, { status: 'refused', reason: r.reason, checks: r.checks, how_to_get_served: how });
        }
        log(`  served${r.agent?.linkedAddress ? ` (agent known on ${r.agent.linkedChain} as ${r.agent.linkedAddress})` : ''}`);
        return send(res, 200, {
          status: 'served',
          item: options.item,
          checks: r.checks,
          attestation: r.attestation,
          buyer: r.agent,
        });
      }
      return send(res, 404, { error: 'Not found' });
    } catch (error) {
      log(`  error: ${error instanceof Error ? error.message : String(error)}`);
      return send(res, 500, { error: error instanceof Error ? error.message : String(error) });
    }
  });
}
