"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.encrypt = encrypt;
exports.decrypt = decrypt;
exports.hash = hash;
exports.generateId = generateId;
const crypto_1 = __importDefault(require("crypto"));
const ENCRYPTION_ALGORITHM = 'aes-256-gcm';
const MASTER_KEY = process.env.MASTER_KEY || 'default-dev-key-change-in-production';
// Derive a 32-byte key from master key
function deriveKey() {
    return crypto_1.default.scryptSync(MASTER_KEY, 'salt', 32);
}
function encrypt(plaintext) {
    const iv = crypto_1.default.randomBytes(16);
    const cipher = crypto_1.default.createCipheriv(ENCRYPTION_ALGORITHM, deriveKey(), iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}
function decrypt(ciphertext) {
    const buffer = Buffer.from(ciphertext, 'base64');
    const iv = buffer.subarray(0, 16);
    const authTag = buffer.subarray(16, 32);
    const encrypted = buffer.subarray(32);
    const decipher = crypto_1.default.createDecipheriv(ENCRYPTION_ALGORITHM, deriveKey(), iv);
    decipher.setAuthTag(authTag);
    return decipher.update(encrypted) + decipher.final('utf8');
}
function hash(data) {
    return crypto_1.default.createHash('sha256').update(data).digest('hex');
}
function generateId() {
    return crypto_1.default.randomBytes(16).toString('hex');
}
