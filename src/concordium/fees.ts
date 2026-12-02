// src/concordium/fees.ts
// What one verification costs the service on a given network. Concordium prices transactions in energy (NRG);
// the chain itself holds the euro-per-energy and microCCD-per-euro rates, so the euro cost is fixed by governance
// and the CCD cost follows the CCD/EUR rate (https://docs.concordium.com/en/mainnet/docs/protocol/transaction-fees.html).
// SDK-free on purpose: the arithmetic is unit-tested without loading the ESM SDK.

export interface Ratio {
  numerator: bigint;
  denominator: bigint;
}

/** Energy that one paid verification spends, measured on testnet (ccdexplorer, 27 Nov 2026). */
export const VERIFICATION_ENERGY = {
  /** The client's transfer, sponsored by the service (x402 exact, sponsored fees): tx 9cd79f15… */
  sponsoredPayment: 635n,
  /** The attestation, RegisterData of up to 256 bytes: tx f9d40bcb… */
  attestation: 708n,
};

export interface FeeQuote {
  energy: bigint;
  euro: number;
  microCcd: bigint;
}

/** price (microCCD) = energy × euroPerEnergy × microCCDPerEuro, the chain's own formula. */
export function priceOf(energy: bigint, euroPerEnergy: Ratio, microCcdPerEuro: Ratio): FeeQuote {
  const microCcd =
    (energy * euroPerEnergy.numerator * microCcdPerEuro.numerator) /
    (euroPerEnergy.denominator * microCcdPerEuro.denominator);
  const euro = (Number(energy) * Number(euroPerEnergy.numerator)) / Number(euroPerEnergy.denominator);
  return { energy, euro, microCcd };
}

export function formatCcd(microCcd: bigint): string {
  const whole = microCcd / 1_000_000n;
  const fraction = (microCcd % 1_000_000n).toString().padStart(6, '0');
  return `${whole}.${fraction} CCD`;
}

export function formatEuro(euro: number): string {
  return euro >= 0.01 ? `€${euro.toFixed(4)}` : `€${euro.toFixed(6)}`;
}
