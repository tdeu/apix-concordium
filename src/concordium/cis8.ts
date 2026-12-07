// src/concordium/cis8.ts
// Cross-chain identity: link an Ethereum key to the agent's Concordium account (CIS-8 External Key Registry),
// then attach that link to the agent in the Agent Registry (CIS-8004 external reference).
// Flow from https://docs.concordium.com/en/mainnet/how-to/integrations/agent-registry.html
import { AccountAddress } from '@concordium/web-sdk';
import { NetworkConfig } from './config';
import { Wallet, Submitted } from './chain';
import { callTool, listTools, BuiltPayload } from './mcp';
import { submitBuilt } from './registry';
import { EvmKey, personalSign } from './evm';

export const EVM_KEY_TYPE = 'secp256k1-uncompressed';
export const EVM_PROOF_SCHEME = 'ethereum-personal-sign';

export interface ExternalKeyId {
  namespace: string;
  key_type: string;
  public_key_hex: string;
}

export function evmExternalKey(key: EvmKey, chain: string): ExternalKeyId {
  return { namespace: chain, key_type: EVM_KEY_TYPE, public_key_hex: key.publicKeyUncompressed };
}

/** The canonical bytes come back as a hex string, alone or inside an object. */
function pickHex(value: unknown): string {
  if (typeof value === 'string') {
    const h = value.startsWith('0x') ? value.slice(2) : value;
    if (/^[0-9a-fA-F]+$/.test(h)) return h;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/hex|bytes|canonical/i.test(k) && typeof v === 'string') {
        const h = v.startsWith('0x') ? v.slice(2) : v;
        if (/^[0-9a-fA-F]+$/.test(h)) return h;
      }
    }
  }
  throw new Error(`Unexpected canonical bytes from the registry: ${JSON.stringify(value).slice(0, 300)}`);
}

export interface LinkResult extends Submitted {
  externalKey: ExternalKeyId;
}

/** CIS-8: prove (with the Ethereum key) and record (with the Concordium account) that both belong to the same owner. */
export async function linkEvmKey(cfg: NetworkConfig, wallet: Wallet, key: EvmKey, chain: string): Promise<LinkResult> {
  const sender = AccountAddress.toBase58(wallet.sender);
  const externalKey = evmExternalKey(key, chain);
  const canonical = pickHex(
    await callTool('build_cis8_canonical_bytes', {
      network: cfg.network,
      concordium_account: sender,
      external_namespace: chain,
      external_key_namespace: chain,
      external_key_type: EVM_KEY_TYPE,
      external_public_key_hex: key.publicKeyUncompressed,
      proof_scheme: EVM_PROOF_SCHEME,
    })
  );
  const signature = personalSign(key.privateKey, Buffer.from(canonical, 'hex'));
  const payload = await callTool<BuiltPayload>('build_cis8_register', {
    network: cfg.network,
    sender,
    external_key: externalKey,
    proof: { scheme: EVM_PROOF_SCHEME, signature_hex: signature },
    metadata: null,
  });
  return { ...(await submitBuilt(cfg, wallet, cfg.cis8, 'registerExternalKey', payload)), externalKey };
}

export async function ownerOfKey(cfg: NetworkConfig, externalKey: ExternalKeyId): Promise<unknown> {
  return callTool('owner_of_key', { network: cfg.network, external_key: externalKey });
}

/** The key as the CIS-8 registry stored it (it normalises Ethereum keys to the compressed form). */
export async function storedKey(cfg: NetworkConfig, externalKey: ExternalKeyId): Promise<ExternalKeyId | undefined> {
  const reg = (await ownerOfKey(cfg, externalKey)) as { external_key?: ExternalKeyId } | null;
  return reg?.external_key;
}

/** The external reference that points an agent at a CIS-8 binding: {contract_address, kind: "Cis8", key}. */
export function cis8Reference(cfg: NetworkConfig, externalKey: ExternalKeyId): Record<string, unknown> {
  return {
    contract_address: { index: Number(cfg.cis8.index), subindex: Number(cfg.cis8.subindex) },
    kind: 'Cis8',
    key: externalKey,
  };
}

/**
 * CIS-8004 setExternalReference on an existing agent. The JSON shape of external_reference is not in the docs:
 * on a rejection the registry's own schemas are returned so the shape can be fixed (nothing is signed before
 * the dry run passes).
 */
export async function attachReference(
  cfg: NetworkConfig,
  wallet: Wallet,
  tokenId: number,
  externalKey: ExternalKeyId
): Promise<Submitted> {
  const sender = AccountAddress.toBase58(wallet.sender);
  try {
    const payload = await callTool<BuiltPayload>('build_set_external_reference', {
      network: cfg.network,
      sender,
      token_id: tokenId,
      external_reference: cis8Reference(cfg, externalKey),
    });
    return await submitBuilt(cfg, wallet, cfg.cis8004, 'setExternalReference', payload);
  } catch (error) {
    const tools = await listTools().catch(() => []);
    const schemas = tools.filter(t => ['build_set_external_reference', 'agent_by_external_reference'].includes(t.name));
    const err = new Error(`${error instanceof Error ? error.message : String(error)}`) as Error & { schemas?: unknown };
    err.schemas = schemas;
    throw err;
  }
}
