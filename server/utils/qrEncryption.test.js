const { encrypt, decrypt, validateSecret } = require('./qrEncryption');

// Set a test secret
process.env.QR_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const key = validateSecret(process.env.QR_SECRET);

const testCode = 'my-test-ticket-code-12345';
const encrypted = encrypt(testCode, key);
console.log('encrypted:', JSON.stringify(encrypted));

const decrypted = decrypt(encrypted.ciphertext, encrypted.iv, encrypted.authTag, key);
console.log('decrypted:', decrypted);
console.log('Match:', decrypted === testCode);