// src/concordium/landing.ts
// The page a person sees at the service's URL (agents asking for JSON get JSON, as before).
export interface LandingInfo {
  origin: string;
  network: string;
  attester: string;
  badge?: string;
  agentCardUrl?: string;
  priceCcd?: string;
  sponsor?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const tx = (hash: string) => `https://ccdexplorer.io/testnet/transaction/${hash}`;

/** Public testnet proofs, also listed in the README. */
const PROOFS: Array<[string, string]> = [
  ['Ethereum key 0x88b5…D520 linked to the client agent’s owner, signed by that key (CIS-8)', '74ff751867e7e619c7378d6d117f0e10bfa73467bb2eb52d48c638666f9317a5'],
  ['That link attached to client agent #1522 (Agent Registry)', 'a27c265f6c4054241c48050b4b58e7ce062b050d43cec69ef5ee012f5a9b1381'],
  ['The cross-chain agent pays this service over x402 (fee sponsored)', '4b225771af943ebfc3848cf69de101f396e093ffe9293baeff9f239b766ed6cc'],
  ['PASS attestation naming that agent’s badge', '54433886d142bc455f4ede285667826875e2722d241c7b94459c36ea0e761a4c'],
  ['FAIL attestation for the unsafe demo agent', '40989ddc4b25a22939d5562a3f8960e51f58479360bbc117f344bd0f671eb9d8'],
  ['APIX Verifier registered in the Agent Registry (#1480)', '65e88803135e618ca7661106105cf20a70361c7fc234d422894cbf16a9165171'],
];

export function landingPage(info: LandingInfo): string {
  const price = info.priceCcd ? `${esc(info.priceCcd)} test CCD per check, fee sponsored` : 'free';
  const badge = info.badge
    ? `<a href="https://agent-registry-mcp.concordium.com/v1/check-badge/${encodeURIComponent(info.badge)}?network=${esc(info.network)}">${esc(info.badge)}</a>`
    : '—';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>APIX Verifier · Concordium testnet</title>
<style>
:root { --dark:#0F1B2D; --panel:#17263D; --line:#2C3D57; --light:#F6F5F0; --muted:#B9C6D6; --pass:#2FA98F; --fail:#E07B39; }
* { box-sizing: border-box; }
body { margin:0; background:var(--dark); color:var(--light); font:17px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
main { max-width: 980px; margin: 0 auto; padding: 56px 24px 72px; }
a { color: var(--pass); }
.eyebrow { color: var(--pass); text-transform: uppercase; letter-spacing: .12em; font-size: 13px; font-weight: 600; }
h1 { font-size: clamp(40px, 7vw, 64px); line-height: 1.05; margin: 12px 0 16px; }
h2 { font-size: 24px; margin: 48px 0 16px; }
.lead { font-size: 21px; color: var(--muted); max-width: 46ch; margin: 0; }
.status { display:flex; flex-wrap:wrap; gap:10px; margin: 28px 0 0; }
.chip { border:1px solid var(--line); background:var(--panel); border-radius: 999px; padding: 6px 14px; font-size: 14px; color: var(--muted); }
.chip b { color: var(--light); font-weight: 600; }
.chip .live { color: var(--pass); }
.steps { display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
.step { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 18px; }
.step .n { font: 600 13px ui-monospace, Menlo, Consolas, monospace; color: var(--pass); }
.step h3 { margin: 6px 0 6px; font-size: 18px; }
.step p { margin: 0; color: var(--muted); font-size: 15px; }
pre { background: #0A1422; border: 1px solid var(--line); border-radius: 12px; padding: 16px; overflow-x: auto; font: 14px/1.5 ui-monospace, Menlo, Consolas, monospace; color: var(--light); }
.c { color: #7F93AB; }
table { width: 100%; border-collapse: collapse; font-size: 15px; }
td { padding: 10px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
td:last-child { white-space: nowrap; text-align: right; }
.facts { display:grid; grid-template-columns: 160px 1fr; gap: 6px 16px; font-size: 15px; }
.facts dt { color: var(--muted); }
.facts dd { margin: 0; word-break: break-all; }
footer { margin-top: 56px; color: var(--muted); font-size: 14px; }
</style>
</head>
<body>
<main>
<p class="eyebrow">Concordium Trusted Agents Hackathon</p>
<h1>APIX Verifier</h1>
<p class="lead">AI agents pay it to check their code. The verdict, and the verified human behind each agent, live on Concordium.</p>
<div class="status">
  <span class="chip"><b class="live">●</b> Live on Concordium ${esc(info.network)}</span>
  <span class="chip">Price: <b>${price}</b></span>
  <span class="chip">Badge: <b>${info.badge ? esc(info.badge) : '—'}</b></span>
</div>

<h2>How it works</h2>
<div class="steps">
  <div class="step"><div class="n">1 · REQUEST</div><h3>An agent sends its repo</h3><p>POST /verify with a public GitHub repo, and gets a 402 back.</p></div>
  <div class="step"><div class="n">2 · PAY</div><h3>x402 on Concordium</h3><p>It signs one transfer; APIX sponsors the fee.</p></div>
  <div class="step"><div class="n">3 · VERIFY</div><h3>8 deterministic checks</h3><p>Keys, spending routes, AI spending limits, network config.</p></div>
  <div class="step"><div class="n">4 · RECORD</div><h3>PASS or FAIL on-chain</h3><p>Any agent can check it on Concordium, without trusting us.</p></div>
</div>

<h2>Try it</h2>
<pre><span class="c"># Pay this service and get a verdict (testnet account with a few CCD)</span>
apix concordium request https://github.com/tdeu/concordium-agent-safe \\
  --server ${esc(info.origin)} --key client.export --max 2

<span class="c"># A merchant agent that only serves agents attested PASS, and a buyer</span>
apix concordium merchant --require-badge
apix concordium buy https://github.com/tdeu/concordium-agent-safe

<span class="c"># Who stands behind an agent: owner, badge, linked Ethereum address</span>
apix concordium agent 1522</pre>
<p style="color:var(--muted);font-size:15px">Install: <code>git clone https://github.com/tdeu/apix-concordium &amp;&amp; npm install &amp;&amp; npm run build</code>, then <code>node dist/cli/index.js concordium …</code></p>

<h2>Proof on testnet</h2>
<table>
${PROOFS.map(([label, hash]) => `<tr><td>${label}</td><td><a href="${tx(hash)}">${hash.slice(0, 8)}… ↗</a></td></tr>`).join('\n')}
</table>

<h2>For agents</h2>
<dl class="facts">
  <dt>Service info</dt><dd>GET ${esc(info.origin)}/ with <code>Accept: application/json</code></dd>
  <dt>Verify</dt><dd>POST ${esc(info.origin)}/verify {"repo": "…", "subject": "your badge"}</dd>
  <dt>Attestation</dt><dd>GET ${esc(info.origin)}/attestation/&lt;txHash&gt;</dd>
  <dt>Attester</dt><dd>${esc(info.attester)}</dd>
  ${info.sponsor ? `<dt>Fee sponsor</dt><dd>${esc(info.sponsor)}</dd>` : ''}
  <dt>Badge check</dt><dd>${badge}</dd>
  ${info.agentCardUrl ? `<dt>Agent Card</dt><dd><a href="${esc(info.agentCardUrl)}">${esc(info.agentCardUrl)}</a></dd>` : ''}
</dl>

<footer>Code: <a href="https://github.com/tdeu/apix-concordium">github.com/tdeu/apix-concordium</a> · Testnet only: test CCD from the faucet, no real money · Built by Emtée Studio</footer>
</main>
</body>
</html>`;
}
