const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const sliceSize = 8192;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const slice = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function generateEcdhKeyPair(): Promise<{
  keyPair: CryptoKeyPair;
  publicJwkJson: string;
}> {
  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey"],
  );
  const jwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
  return {
    keyPair,
    publicJwkJson: JSON.stringify(jwk),
  };
}

export async function deriveSharedAesKey(
  privateKey: CryptoKey,
  remotePublicJwkJson: string,
): Promise<CryptoKey> {
  const jwk = JSON.parse(remotePublicJwkJson) as JsonWebKey;
  const remotePublicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  return crypto.subtle.deriveKey(
    { name: "ECDH", public: remotePublicKey },
    privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBuffer(
  key: CryptoKey,
  plaintext: ArrayBuffer | Uint8Array<ArrayBuffer>,
): Promise<{ iv: string; data: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext,
  );
  return {
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptBuffer(
  key: CryptoKey,
  ivBase64: string,
  dataBase64: string,
): Promise<ArrayBuffer> {
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(dataBase64);
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext,
  );
}

export async function encryptText(
  key: CryptoKey,
  text: string,
): Promise<{ iv: string; data: string }> {
  const encoded = encoder.encode(text);
  const copy = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  copy.set(encoded);
  return encryptBuffer(key, copy);
}

export async function decryptText(
  key: CryptoKey,
  ivBase64: string,
  dataBase64: string,
): Promise<string> {
  const plain = await decryptBuffer(key, ivBase64, dataBase64);
  return decoder.decode(plain);
}
