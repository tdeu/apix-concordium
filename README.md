# APIX Verifier on Concordium

**An AI agent that other agents pay to check their code, and that records the verdict on Concordium.**

AI agents now pay agents they have never met, and the code behind them holds keys and moves money.
APIX Verifier checks that code before anyone trusts it, and makes the result something any agent can
rely on without trusting us:

- **A verified human stands behind each side.** The verifier and its clients are registered agents with
  Verified by Concordium badges; their owner accounts come from a Concordium identity.
- **Agents from other chains are welcome.** The demo client agent carries an Ethereum address, linked to
  its Concordium owner by a signature from that Ethereum key (CIS-8). Known on Ethereum as `0x88b5…D520`,
  it pays, gets verified, and its PASS is traceable to a verified owner.
- **Every verification is a record.** Each paid check leaves an on-chain attestation: verdict, report
  hash, code hash, commit, and the badge of the agent that was checked. Anyone can audit it later.
- **Paid agent to agent.** x402 with sponsored transactions: the client signs one transfer, APIX pays the fee.

Built for the [Concordium Trusted Agents Hackathon](https://www.encodeclub.com/programmes/concordium-trusted-agents-hackathon) (Encode Club, Nov–Dec 2026), on the APIX verification engine by Emtée Studio.

## How it works

```
 Client agent                     APIX Verifier (agent #1480, badge JyP9XfKkFPMSms2qdYnyD)        Concordium testnet
      │  POST /verify {repo}                 │                                                    │
      │─────────────────────────────────────>│                                                    │
      │  402 Payment Required: 1 CCD         │                                                    │
      │<─────────────────────────────────────│                                                    │
      │  signs the transfer (x402 exact)     │                                                    │
      │─────────────────────────────────────>│ verifies + co-signs as sponsor (fees paid by APIX) │
      │                                      │───────────────────────────────────────────────────>│ payment
      │                                      │ downloads the repo, runs the checks               │
      │                                      │ records verdict + report hash (RegisterData)       │
      │                                      │───────────────────────────────────────────────────>│ attestation
      │  verdict, report, both tx links      │                                                    │
      │<─────────────────────────────────────│                                                    │
```

Any third party can then check, from the chain alone, that a given app was verified, by whom,
with what result, at which commit, and that the report they hold is the one that was attested.
`apix concordium trust` does exactly that before an agent deals with an app: it answers ALLOW only
if the app's current commit is attested PASS by an attester it trusts (and, if the attestation names
an agent, that agent's Verified by Concordium badge is valid).

## Concordium components used

| Component | How APIX uses it |
|---|---|
| **Agent Registry (CIS-8004)** | APIX Verifier is registered as agent #1480 with an A2A Agent Card whose SHA-256 is pinned on-chain |
| **Verified by Concordium badge** | `JyP9XfKkFPMSms2qdYnyD` (valid: `apix concordium check JyP9XfKkFPMSms2qdYnyD`). The owner account is backed by a Concordium identity |
| **Agent Registry MCP server** | Builds every registry payload (`build_agent_card`, `build_register`, `build-set-agent-uri`, `build_cis8_register`, `build_set_external_reference`, `check-badge`, `owner_of_key`); signing stays local |
| **x402 payments** | Official `@x402/concordium` package (exact scheme): APIX runs its own facilitator |
| **Sponsored transactions** | The client signs only its transfer; APIX's sponsor account adds its signature and pays the fee |
| **Identity-backed accounts** | Owner, attester and client accounts each come from a Concordium identity (testnet identity provider) |
| **RegisterData** | Each attestation: verdict, report SHA-256, code tree hash, commit, optional client badge (≤ 256 bytes, no smart contract) |
| **CIS-8 External Key Registry** | The client agent's Ethereum key is bound to its owner account by that key's own signature (`apix concordium link-evm`), then attached to agent #1522 as its external reference. `apix concordium agent 1522` shows owner, badge and the linked `0x88b5…` address from the chain |

## Live on testnet

Hosted verifier (testnet): **https://apix-verifier.vercel.app** — try it as a client agent:

```bash
node dist/cli/index.js concordium request https://github.com/tdeu/concordium-agent-safe \
  --server https://apix-verifier.vercel.app --key /keys/client.export --max 2
```

| What | Link |
|---|---|
| Agent registration (APIX Verifier #1480) | [65e88803…](https://ccdexplorer.io/testnet/transaction/65e88803135e618ca7661106105cf20a70361c7fc234d422894cbf16a9165171) |
| Badge second pass (card with token address pinned) | [ecfbff7c…](https://ccdexplorer.io/testnet/transaction/ecfbff7ca580283cc2be1cd0a5ddcae29b8c2f84ab8fd512af702a59ef758bd8) |
| x402 payment for [concordium-agent-unsafe](https://github.com/tdeu/concordium-agent-unsafe) | [eef5a3e9…](https://ccdexplorer.io/testnet/transaction/eef5a3e99afb946c00a69194161647db992b482d70dffdacad70ff08006b33f9) |
| Attestation **FAIL** for concordium-agent-unsafe (commit 5a5f4d18c89d) | [40989ddc…](https://ccdexplorer.io/testnet/transaction/40989ddc4b25a22939d5562a3f8960e51f58479360bbc117f344bd0f671eb9d8) |
| x402 payment for [concordium-agent-safe](https://github.com/tdeu/concordium-agent-safe) | [be59db8d…](https://ccdexplorer.io/testnet/transaction/be59db8d1cac43bd35deeb137587ed52463eeeb8f0dad6bcef876246f5001f3f) |
| Attestation **PASS** for concordium-agent-safe (commit d40a1900e1f1) | [e56174bd…](https://ccdexplorer.io/testnet/transaction/e56174bd517f1dd32b9dcf25bf156c029def0f2fb4a9256704b3b2a78b8e92f8) |
| Client agent registration (APIX Demo Client Agent #1522, badge `JyP9YTHyNUJRd71gBmtEL`) | [12271e02…](https://ccdexplorer.io/testnet/transaction/12271e02374a285f59870eb3ba8d6e2bbaef2db63ba1bdd0bc094ed3ad32a740) |
| Full flow: client agent pays for a check of concordium-agent-safe | [f0158302…](https://ccdexplorer.io/testnet/transaction/f015830254fa89e9eeeb09a50b7e1c0be82754966fc1ab4a8db20f1a77363ae7) |
| Full flow: attestation **PASS** naming the client agent's badge (`apix concordium trust … --require-badge` → ALLOW) | [82efcc71…](https://ccdexplorer.io/testnet/transaction/82efcc712a08d20288467cabf05bbd47125e63455d09ad6a72eeca075a946841) |
| Hosted service: client agent pays the verifier on Vercel | [9cd79f15…](https://ccdexplorer.io/testnet/transaction/9cd79f15b1209ad2552200531983ec410e90b4f19db70e85e7575616c41ff43f) |
| Hosted service: attestation **PASS** for concordium-agent-safe, naming the client agent's badge | [f9d40bcb…](https://ccdexplorer.io/testnet/transaction/f9d40bcb4381e7023be22ffbf642b467d5399a348d78357664a6018382b3863d) |
| Cross-chain: client agent's Ethereum key (Sepolia, `0x88b5c257B8BE7Fe0010F14625cB68b4aD45bD520`) linked to its owner account, proven by that key's signature (CIS-8) | [74ff7518…](https://ccdexplorer.io/testnet/transaction/74ff751867e7e619c7378d6d117f0e10bfa73467bb2eb52d48c638666f9317a5) |
| Cross-chain: the link attached to client agent #1522 (CIS-8004 external reference) | [a27c265f…](https://ccdexplorer.io/testnet/transaction/a27c265f6c4054241c48050b4b58e7ce062b050d43cec69ef5ee012f5a9b1381) |
| Cross-chain agent pays the hosted verifier | [4b225771…](https://ccdexplorer.io/testnet/transaction/4b225771af943ebfc3848cf69de101f396e093ffe9293baeff9f239b766ed6cc) |
| Attestation **PASS** naming that agent's badge: from `0x88b5…` to agent #1522 to a verified owner and a PASS | [54433886…](https://ccdexplorer.io/testnet/transaction/54433886d142bc455f4ede285667826875e2722d241c7b94459c36ea0e761a4c) |
| Agent Cards | [APIX Verifier](https://apix-agent-card.vercel.app/.well-known/agent-card.json), [client agent](https://apix-agent-card.vercel.app/client/agent-card.json) |

## What the checks look for

`apix verify` reads the code (it never runs it) and checks eight things:

- keys or Concordium wallet exports committed to the repository
- env files with secrets committed
- secrets exposed through public env variables (`NEXT_PUBLIC_…`)
- browser code that builds a signer from a key
- server routes that sign and send transactions without checking the caller, or with an uncapped amount
- AI tools that can move funds with no amount limit or allowlist
- mainnet hardcoded in code that spends
- whether there is Concordium code to check at all

Each failure comes with a plain-words fix. The report is canonical JSON; its SHA-256 is what goes on-chain.

## Quick start

Requires Node 22.12+ and Concordium testnet accounts exported from Concordium Wallet for Web
(keep the `.export` files outside any git repository: the CLI refuses keys inside one).

```bash
npm install
npm run build

# Check a project locally
node dist/cli/index.js verify examples/concordium-agent-unsafe

# Run the verifier service with x402 (attester receives payments and signs attestations,
# sponsor pays the transaction fees)
node dist/cli/index.js concordium serve \
  --key /keys/attester.export --sponsor-key /keys/sponsor.export --price 1 \
  --badge JyP9XfKkFPMSms2qdYnyD --card https://apix-agent-card.vercel.app/.well-known/agent-card.json

# Act as a client agent: pay and get a verdict
node dist/cli/index.js concordium request https://github.com/tdeu/concordium-agent-safe \
  --key /keys/client.export --max 2

# Check any attestation from the chain
node dist/cli/index.js concordium attestation <txHash> --attester <attester account> --report <report.json>

# Before dealing with an app: ALLOW only if its *current* commit is attested PASS
# by the trusted attester (read from the chain; the service only gives the pointer)
node dist/cli/index.js concordium trust https://github.com/tdeu/concordium-agent-safe \
  --attester 34hyqL9dYjS1rnLfacRKVFPTZouPACo2waETtVqiVjFuRDpFJc --verifier http://localhost:8402
```

### A merchant agent that only serves verified agents

```bash
# Merchant: sells something, serves only agents whose *current* code is attested PASS (checked on-chain)
node dist/cli/index.js concordium merchant --require-badge

# Buyer: presents the attestation it got from APIX Verifier (read from apix-response.json)
node dist/cli/index.js concordium buy https://github.com/tdeu/concordium-agent-safe
```

No attestation, a FAIL, or code changed since the attestation: `REFUSED`, with how to get verified.
A PASS on the current commit, signed by the trusted attester, with a valid badge: `SERVED`, and the
merchant sees who stands behind the buyer, including its linked Ethereum address.

Registering your own agent: `apix concordium card` → host the file → `apix concordium register` →
`apix concordium card --token-id <id>` → re-host → `apix concordium pin`.

Bringing an agent from another chain: `apix concordium evm-key --out <file outside any repo>` (or use the
agent's existing key) → `apix concordium link-evm --key <owner export> --evm-key <file> --token-id <id>` →
`apix concordium agent <id>` shows the linked Ethereum address next to the owner and badge.

## Hosting the service (Vercel)

The same service runs as a serverless function (`api/index.mjs` → `src/serverless.ts`, bundled as an ES module).
Keys are never files on the host: they are Vercel encrypted environment variables.

| Variable | Content |
|---|---|
| `APIX_ATTESTER_KEY_JSON` | content of the attester's wallet export (receives payments, signs attestations) |
| `APIX_SPONSOR_KEY_JSON` | content of the sponsor's wallet export (pays the x402 transaction fees) |
| `APIX_PRICE_CCD` | price per verification, default `1` |
| `APIX_BADGE` | the verifier's Agent Registry token id |
| `APIX_CARD_URL` | URL of the hosted agent card |

The function is limited to testnet. The attestation index (`GET /attestations`) is best effort on a
serverless host; the chain is the source of truth, and `apix trust --tx` checks it directly.

## Path to production

**What it costs to run.** One paid verification is two transactions: the client's x402 transfer (sponsored, so the
service pays its fee) and the attestation. Concordium prices fees in euros through on-chain parameters, so the cost
is predictable. Measured with `apix concordium fees --network mainnet` (live chain parameters, 2 Dec 2026):

| | Energy | Fee |
|---|---|---|
| Sponsored x402 payment | 635 NRG | €0.0127 |
| Attestation (RegisterData) | 708 NRG | €0.0142 |
| **Per verification** | **1,343 NRG** | **€0.027** (≈ 11.2 CCD) |
| 1,000 verifications a month | | €26.86 |

**Pricing.** The demo charges 1 test CCD. On mainnet that would not cover the fees (1 CCD ≈ €0.0024), so the
production price is set in euros, with fees under 15% of it: for example €0.25 per verification. Settling in a
euro stablecoin over x402, rather than CCD, removes the exchange-rate risk on both sides.

**Steps to mainnet**

1. **Identity and registration.** Create the owner, attester and sponsor accounts from a real (KYC'd) Concordium
   identity, register APIX Verifier in the mainnet Agent Registry, and pin its Agent Card with the badge.
   Clients check the attester through that identity-backed badge, exactly as on testnet.
2. **Keys.** Today the attester and sponsor keys are encrypted environment variables on the host. In production they
   move to a key management service, the sponsor account holds only a float topped up by a monitored job, and the
   attester key can be rotated: trust decisions name the attester account, so a rotation is announced through the
   Agent Card.
3. **Service.** The serverless function is enough at low volume (each run fits in its 120 s limit). The attestation
   index moves from `/tmp` to a database, with rate limits and repo size limits per client. None of this touches
   trust: anyone can re-check an attestation from the chain (`apix concordium trust --tx`).
4. **Checks.** The 8 rules are deterministic on purpose: anyone can re-run them on the attested commit and get the same
   verdict, which an AI verdict cannot promise. Production adds rules, versions them (the attestation already records
   the APIX version) and publishes them.
5. **From code to running agent.** An attestation covers a commit and its file tree hash, not the process an agent is
   running. The next step binds them: the agent's own Agent Card declares the commit it runs, and a buyer requires
   that commit to be attested PASS before paying it.

**Who pays.** Agent builders who want to be trusted by agents that pay them, and platforms or marketplaces that
require a PASS before listing an agent. The buyer side's check is free: it reads the chain.

## Repository

- `src/verify`: the checks and the report format
- `src/concordium`: registry, badge, attestations, x402 payments, the HTTP service
- `src/cli`: the `apix` command
- `examples/`: the two demo agents (also published as their own repos)

MIT licence. Emtée Studio.
