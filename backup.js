'use strict';
// The free service has no durable disk. Replicate an encrypted checkpoint to both players.
const crypto = require('node:crypto');
const secret = process.env.SAVE_SECRET || 'city74-online-default-save-secret';
const key = crypto.createHash('sha256').update(secret).digest();
exports.enabled = true;
exports.seal = (data) => {
  const nonce = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, nonce);
  const body = Buffer.concat([c.update(JSON.stringify(data),'utf8'), c.final()]);
  return Buffer.concat([nonce,c.getAuthTag(),body]).toString('base64');
};
exports.open = (value) => {
  if (!key || typeof value !== 'string' || value.length > 96000) return null;
  try {
    const raw = Buffer.from(value,'base64');
    const d = crypto.createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));
    d.setAuthTag(raw.subarray(12,28));
    const data = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
    if(data.version!==3 || !data.profiles || !Array.isArray(data.shops))return null;
    return data;
  } catch {return null}
};
