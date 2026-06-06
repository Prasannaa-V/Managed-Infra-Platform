"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateIdempotencyKey = generateIdempotencyKey;
exports.generateDeploymentId = generateDeploymentId;
exports.generateBuildId = generateBuildId;
exports.generateProjectId = generateProjectId;
exports.generateDomainId = generateDomainId;
exports.generateArtifactId = generateArtifactId;
exports.generateEnvironmentVariableId = generateEnvironmentVariableId;
const crypto_1 = require("crypto");
function generateIdempotencyKey(userId, action, payload) {
    const data = `${userId}:${action}:${JSON.stringify(payload)}`;
    return (0, crypto_1.createHash)('sha256').update(data).digest('hex');
}
function generateDeploymentId() {
    return `dpl_${(0, crypto_1.randomBytes)(12).toString('hex')}`;
}
function generateBuildId() {
    return `bld_${(0, crypto_1.randomBytes)(12).toString('hex')}`;
}
function generateProjectId() {
    return `prj_${(0, crypto_1.randomBytes)(12).toString('hex')}`;
}
function generateDomainId() {
    return `dom_${(0, crypto_1.randomBytes)(12).toString('hex')}`;
}
function generateArtifactId() {
    return `art_${(0, crypto_1.randomBytes)(12).toString('hex')}`;
}
function generateEnvironmentVariableId() {
    return `env_${(0, crypto_1.randomBytes)(12).toString('hex')}`;
}
