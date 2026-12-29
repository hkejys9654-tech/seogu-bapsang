// 실명 보고서 잠그기: 여기 있는 것은 "잠그는 열쇠"뿐이라 공개돼도 안전합니다. 여는 열쇠는 저장소·서버에 두지 않습니다.
const crypto = require("node:crypto");
const REPORT_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAypaY7YJI03q+G8CCFj94
UEljISgU+dVBPRHSk/HEgFY9+EOowkPOE0X5SeqSUP1a2wzOZ9JZTyOlMTmu0KrF
pb7mPdx770X0puZrOZAHtQUiJOdCPWFboaS+IM6+CE+O+Wv1Bx+q7eQIAhh9V7Y8
1eGAoyMhejOeWrA7U3WqzrW1hoJ0tRLOr23I1NKMnpr+gfGH+ZIR8Ag9v8dVXcTm
i7vUOS+3LM2yy9r3DQopY0roeLoM/H24jsnLxsUuPHyaYGt479cBwoBnWH9Yx6n8
yGb1+vykI7Vz/74MoPmScoeDM8+NVdXpRfxhIZXMYdv+dtgKpq5Kg9nP79diaKvH
lts2u1+iAATXPCiVxmwXZtChcZYEmMUDW9FwweAbLao6haRfvlnRys+6jZtZLUnR
pFV8G4YCxJOFARpJINAsKje45oYBySDU/GqsKVKCVxtDDsBndySP19IIcw1B+SSb
RTnvQmM6ytL+tjJ6VlaTsxs+vaOOWFuQPqnudHGnI1NxAgMBAAE=
-----END PUBLIC KEY-----`;
function seal(text, publicKey = REPORT_PUBLIC_KEY) {
  const key = crypto.randomBytes(32), iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
  const lock = crypto.publicEncrypt({ key: publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, key);
  return [lock, iv, c.getAuthTag(), body].map(b => b.toString("base64")).join(".");
}
function unseal(sealed, privateKey) {
  const [lock, iv, tag, body] = String(sealed).split(".").map(s => Buffer.from(s, "base64"));
  const key = crypto.privateDecrypt({ key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, lock);
  const d = crypto.createDecipheriv("aes-256-gcm", key, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
}
module.exports = { seal, unseal };
