/**
 * Fast, memory-efficient in-memory Bloom Filter using typed Uint8Array bitset
 * and FNV-1a + Murmur3-inspired double hashing.
 *
 * Guarantees 0% false negatives; false positives bounded by configured p (default 0.1%).
 */
export class BloomFilter {
  private readonly bitCount: number;
  private readonly hashCount: number;
  private readonly bits: Uint8Array;
  private insertedCount = 0;

  constructor(expectedItems = 10000, falsePositiveRate = 0.001) {
    const n = Math.max(64, expectedItems);
    const p = Math.min(0.25, Math.max(0.00001, falsePositiveRate));
    // Optimal bit array size: m = -(n * ln(p)) / (ln(2)^2)
    this.bitCount = Math.max(512, Math.ceil((-n * Math.log(p)) / (Math.LN2 * Math.LN2)));
    // Optimal hash count: k = (m / n) * ln(2)
    this.hashCount = Math.max(2, Math.min(16, Math.round((this.bitCount / n) * Math.LN2)));
    this.bits = new Uint8Array(Math.ceil(this.bitCount / 8));
  }

  private hashPair(value: string): [number, number] {
    // Hash 1: FNV-1a 32-bit
    let h1 = 0x811c9dc5;
    // Hash 2: DJB2 / Murmur-style mix
    let h2 = 5381;

    for (let i = 0; i < value.length; i++) {
      const ch = value.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 = (Math.imul(h2, 33) ^ ch) >>> 0;
    }

    h1 = h1 >>> 0;
    h2 = (h2 | 1) >>> 0; // Ensure odd step for full period coverage
    return [h1, h2];
  }

  add(rawValue: string): void {
    const value = rawValue.trim().toLowerCase();
    if (!value) return;

    const [h1, h2] = this.hashPair(value);
    for (let i = 0; i < this.hashCount; i++) {
      const bitIndex = ((h1 + Math.imul(i, h2)) >>> 0) % this.bitCount;
      this.bits[bitIndex >> 3] |= 1 << (bitIndex & 7);
    }
    this.insertedCount++;
  }

  addMany(values: Iterable<string>): void {
    for (const v of values) {
      if (v) this.add(v);
    }
  }

  /**
   * Returns `false` if the item is DEFINITELY NOT in the set.
   * Returns `true` if the item MIGHT be in the set (verify with Map/DB).
   */
  mightContain(rawValue: string): boolean {
    const value = rawValue.trim().toLowerCase();
    if (!value) return false;

    const [h1, h2] = this.hashPair(value);
    for (let i = 0; i < this.hashCount; i++) {
      const bitIndex = ((h1 + Math.imul(i, h2)) >>> 0) % this.bitCount;
      if ((this.bits[bitIndex >> 3] & (1 << (bitIndex & 7))) === 0) {
        return false;
      }
    }
    return true;
  }

  clear(): void {
    this.bits.fill(0);
    this.insertedCount = 0;
  }

  getStats() {
    return {
      bitCount: this.bitCount,
      byteSize: this.bits.byteLength,
      hashCount: this.hashCount,
      insertedCount: this.insertedCount,
    };
  }
}
