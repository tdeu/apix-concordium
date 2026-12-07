// src/concordium/evm.ts
// The Ethereum side of a CIS-8 binding: a secp256k1 key, its address, and an Ethereum "personal sign"
// signature over the canonical bytes the registry builds (keccak256 of the EIP-191 prefixed message).
// SDK-free, so it is unit-tested without the ESM SDK.
import { secp256k1 } from '@noble/curves/secp256k1';
import { keccak_256 } from '@noble/hashes/sha3';

export interface EvmKey {
  /** 0x-prefixed checksummed address */
  address: string;
  /** Uncompressed public key, 65 bytes starting with 04, hex without 0x */
  publicKeyUncompressed: string;
  /** Private key, hex without 0x. Never printed. */
  privateKey: string;
}

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

function strip0x(value: string): string {
  return value.startsWith('0x') || value.startsWith('0X') ? value.slice(2) : value;
}

export function checksumAddress(lowerHex40: string): string {
  const lower = strip0x(lowerHex40).toLowerCase();
  const hash = hex(keccak_256(Buffer.from(lower, 'utf8')));
  return '0x' + [...lower].map((c, i) => (parseInt(hash[i], 16) >= 8 ? c.toUpperCase() : c)).join('');
}

export function evmKeyFromPrivate(privateKeyHex: string): EvmKey {
  const privateKey = strip0x(privateKeyHex).toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(privateKey)) throw new Error('An Ethereum private key is 32 bytes of hex.');
  const pub = secp256k1.getPublicKey(Buffer.from(privateKey, 'hex'), false); // 65 bytes, 04 || X || Y
  const address = checksumAddress(hex(keccak_256(pub.slice(1)).slice(12)));
  return { address, publicKeyUncompressed: hex(pub), privateKey };
}

export function generateEvmKey(): EvmKey {
  return evmKeyFromPrivate(hex(secp256k1.utils.randomPrivateKey()));
}

/** EIP-191 personal sign over raw bytes: keccak256("\x19Ethereum Signed Message:\n" + len + message). */
export function personalMessageHash(message: Uint8Array): Uint8Array {
  const prefix = Buffer.from(`\x19Ethereum Signed Message:\n${message.length}`, 'utf8');
  return keccak_256(Buffer.concat([prefix, Buffer.from(message)]));
}

/** Returns the 65-byte signature r || s || v (v = 27 or 28), hex without 0x, as wallets produce it. */
export function personalSign(privateKeyHex: string, message: Uint8Array): string {
  const sig = secp256k1.sign(personalMessageHash(message), Buffer.from(strip0x(privateKeyHex), 'hex'));
  return sig.toCompactHex() + (27 + sig.recovery).toString(16).padStart(2, '0');
}

/** Address that produced a personal-sign signature (for checks and tests). */
export function recoverPersonalSigner(message: Uint8Array, signatureHex: string): string {
  const sigHex = strip0x(signatureHex);
  const v = parseInt(sigHex.slice(128, 130), 16);
  const sig = secp256k1.Signature.fromCompact(sigHex.slice(0, 128)).addRecoveryBit(v >= 27 ? v - 27 : v);
  const pub = sig.recoverPublicKey(personalMessageHash(message)).toRawBytes(false);
  return checksumAddress(hex(keccak_256(pub.slice(1)).slice(12)));
}

/** Ethereum address of a secp256k1 public key, compressed (33 bytes) or uncompressed (65 bytes). */
export function addressFromPublicKey(publicKeyHex: string): string {
  const point = secp256k1.ProjectivePoint.fromHex(strip0x(publicKeyHex));
  const pub = point.toRawBytes(false);
  return checksumAddress(hex(keccak_256(pub.slice(1)).slice(12)));
}
