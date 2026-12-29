/**
 * Off-main-thread Web Worker for PBKDF2-HMAC-SHA256 blind goal hashing (#58).
 * Keeps 60fps canvas navigation smooth on low-end devices during 100k-iteration key derivation.
 */
const PBKDF2_ITERATIONS = 100_000;

self.onmessage = async (event: MessageEvent<{ id: string; normalized: string; epochSalt: string }>) => {
  const { id, normalized, epochSalt } = event.data;
  try {
    const enc = new TextEncoder();
    const keyMaterial = await self.crypto.subtle.importKey(
      'raw',
      enc.encode(normalized),
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );
    const derivedBits = await self.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(epochSalt),
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    const digest = Array.from(new Uint8Array(derivedBits))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    self.postMessage({ id, digest });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
