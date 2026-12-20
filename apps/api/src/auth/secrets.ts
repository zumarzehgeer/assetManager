/** Passwords, tokens and codes: how each is made and what is kept of it. */
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';

import { hash, verify } from '@node-rs/argon2';
import { jwtVerify, SignJWT } from 'jose';

/** argon2id, the library's default. */
export const hashPassword = (password: string) => hash(password);

/** Checked when there is no such account, so the answer takes as long either way. */
const nobody = hash(randomBytes(32).toString('hex'));

export async function checkPassword(passwordHash: string | undefined, password: string) {
  const matches = await verify(passwordHash ?? (await nobody), password);
  return matches && passwordHash !== undefined;
}

const key = (secret: string) => new TextEncoder().encode(secret);

export const signAccessToken = (secret: string, userId: string) =>
  new SignJWT()
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(key(secret));

/** The user the token is for, or null if it is forged, expired or not one of ours. */
export async function readAccessToken(secret: string, token: string) {
  try {
    const { payload } = await jwtVerify(token, key(secret), {
      algorithms: ['HS256'],
      requiredClaims: ['sub', 'exp'],
    });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

/**
 * Opaque to the app. It starts with the owner's ID so that a device can still be told its
 * account is gone, after the stored tokens have been deleted with it (F34).
 */
export const newRefreshToken = (userId: string) =>
  `${userId}.${randomBytes(32).toString('base64url')}`;

/** A long random token needs no slow hash. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

/** Keyed with the secret: six digits could otherwise be read back from a leaked database. */
export const hashCode = (secret: string, code: string) =>
  createHmac('sha256', secret).update(code).digest('hex');
