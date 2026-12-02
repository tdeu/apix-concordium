import { priceOf, formatCcd, VERIFICATION_ENERGY } from '../../concordium/fees';

describe('priceOf', () => {
  it('applies energy × euro/energy × microCCD/euro', () => {
    // 1 NRG = €0.0001 and 1 € = 100 CCD → 1 NRG = 0.01 CCD
    const quote = priceOf(708n, { numerator: 1n, denominator: 10_000n }, { numerator: 100_000_000n, denominator: 1n });
    expect(quote.euro).toBeCloseTo(0.0708);
    expect(quote.microCcd).toBe(7_080_000n);
    expect(formatCcd(quote.microCcd)).toBe('7.080000 CCD');
  });

  it('counts both transactions of a paid verification', () => {
    expect(VERIFICATION_ENERGY.sponsoredPayment + VERIFICATION_ENERGY.attestation).toBe(1343n);
  });
});
