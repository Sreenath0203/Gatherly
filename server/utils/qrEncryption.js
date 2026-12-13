const crypto = require('crypto');

const algorithm = 'aes-256-gcm';
const keySize = 32; // 256 bits

/**
 * Validate that QR_SECRET is a 32-byte key at server startup.
 * Expected format: 64-character hex string (32 bytes) or base64 string of 32 bytes.
 */
function validateSecret(secret) {
  if (!secret || typeof secret !== 'string') {
    throw new Error('QR_SECRET environment variable is missing');
  }

  // Accept a 64-character hex string encoding exactly 32 bytes.
  if (/^[a-fA-F0-9]{64}$/.test(secret)) {
    return Buffer.from(secret, 'hex');
  }

  // Accept only canonical standard Base64 for exactly 32 bytes:
  // 44 characters, standard alphabet, exactly one trailing '=' pad.
  // Re-encoding and comparing rejects whitespace, URL-safe alphabets,
  // missing/extra padding, ignored characters, and non-zero pad bits.
  if (/^[A-Za-z0-9+/]{43}=$/.test(secret)) {
    const buf = Buffer.from(secret, 'base64');
    if (buf.length === keySize && buf.toString('base64') === secret) {
      return buf;
    }
  }

  throw new Error(
    'QR_SECRET must be a 32-byte key (64 hex chars or canonical Base64 encoding of 32 bytes)'
  );
}

let cachedQrKey = null;

/**
 * Validate and cache the QR key once at server startup.
 * server.js must call this before the server starts listening.
 */
function initializeQrKey() {
  if (!cachedQrKey) {
    cachedQrKey = validateSecret(process.env.QR_SECRET);
  }
  return cachedQrKey;
}

/** Return the startup-validated, cached key without re-parsing the secret. */
function getQrKey() {
  return initializeQrKey();
}

/**
 * Encrypt plain text with AES-256-GCM.
 * @param {string} plain - The plain text to encrypt.
 * @param {Buffer} key - 32-byte key.
 * @returns {{ ciphertext: string, iv: string, authTag: string }}
 */
function encrypt(plain, key) {
  const iv = crypto.randomBytes(12); // 96-bit nonce
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: ciphertext.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
}

/**
 * Decrypt ciphertext with AES-256-GCM.
 * @param {string} ciphertextHex - Hex-encoded ciphertext.
 * @param {string} ivHex - Hex-encoded IV.
 * @param {string} authTagHex - Hex-encoded auth tag.
 * @param {Buffer} key - 32-byte key.
 * @returns {string} - Decrypted plain text.
 */
function decrypt(ciphertextHex, ivHex, authTagHex, key) {
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const ciphertext = Buffer.from(ciphertextHex, 'hex');

  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

module.exports = {
  validateSecret,
  initializeQrKey,
  getQrKey,
  encrypt,
  decrypt
};