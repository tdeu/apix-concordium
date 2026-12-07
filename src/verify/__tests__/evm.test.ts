import { addressFromPublicKey, evmKeyFromPrivate, generateEvmKey, personalSign, recoverPersonalSigner, personalMessageHash } from '../../concordium/evm';

describe('evm', () => {
  it('derives the well-known address of private key 1', () => {
    const key = evmKeyFromPrivate('0'.repeat(63) + '1');
    expect(key.address).toBe('0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf');
    expect(key.publicKeyUncompressed).toMatch(/^04[0-9a-f]{128}$/);
  });

  it('hashes "hello" like eth personal_sign', () => {
    // keccak256("\x19Ethereum Signed Message:\n5hello"), as ethers.hashMessage("hello")
    expect(Buffer.from(personalMessageHash(Buffer.from('hello'))).toString('hex')).toBe(
      '50b2c43fd39106bafbba0da34fc430e1f91e3c96ea2acee2bc34119f92b37750'
    );
  });

  it('signs bytes so that the signer is recovered', () => {
    const key = generateEvmKey();
    const message = Buffer.from('434953...canonical', 'utf8');
    const sig = personalSign(key.privateKey, message);
    expect(sig).toMatch(/^[0-9a-f]{128}(1b|1c)$/);
    expect(recoverPersonalSigner(message, sig)).toBe(key.address);
  });

  it('derives the same address from the compressed key the registry stores', () => {
    const key = generateEvmKey();
    const { secp256k1 } = require('@noble/curves/secp256k1');
    const compressed = Buffer.from(secp256k1.getPublicKey(Buffer.from(key.privateKey, 'hex'), true)).toString('hex');
    expect(addressFromPublicKey(compressed)).toBe(key.address);
    expect(addressFromPublicKey(key.publicKeyUncompressed)).toBe(key.address);
  });
});
