#<Bcript>
To hash a password:

import { genSaltSync, hashSync } from "bcrypt-ts";

const salt = genSaltSync(10);
const result = hashSync("B4c0//", salt);
// Store hash in your password DB

To check a password:

import { compareSync } from "bcrypt-ts";

// Load hash from your password DB
const hash = "xxx";

compareSync("B4c0//", hash); // true
compareSync("not_bacon", hash); // false

Auto-gen a salt and hash at the same time:

import { hashSync } from "bcrypt-ts";

const result = hashSync("bacon", 8);

Usage - Async

To hash a password:

import { genSalt, hash } from "bcrypt-ts";

const salt = await genSalt(10);
const result = await hash("B4c0//", salt);
// Store hash in your password DB

To check a password:

import { compare } from "bcrypt-ts";

// Load hash from your password DB
const hash = "xxxxxx";

await compare("B4c0//", hash); // true
await compare("not_bacon", hash); // false

Auto-gen a salt and hash:

import { hash } from "bcrypt-ts";

const result = await hash("B4c0//", 10);
// Store hash in your password DB
#<Bcript>/

#<JWT>

import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';

interface AuthTokenPayload extends JwtPayload {
  userId: string;
  email: string;
}

const SECRET: jwt.Secret =
  process.env.JWT_SECRET ?? 'super-secreto-de-desarrollo-cambiar-en-prod';

// 1. Codificar y firmar (Encode / Sign)
export function signJwt(
  payload: { userId: string; email: string },
  expiresIn: SignOptions['expiresIn'] = '1h'
): string {
  return jwt.sign(payload, SECRET, {
    algorithm: 'HS256',
    expiresIn,
  });
}

// 2. Verificar y decodificar (Verify / Decode)
export function verifyJwt(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, SECRET, {
    algorithms: ['HS256'],
  });

  if (typeof decoded === 'string') {
    throw new Error('Payload inesperado en el JWT');
  }

  return decoded as AuthTokenPayload;
}

// 3. Decodificar SIN verificar firma (solo lectura del contenido)
export function decodeJwtUnsafe(token: string): AuthTokenPayload | null {
  return jwt.decode(token) as AuthTokenPayload | null;
}

// Ejemplo de uso
const token = signJwt({ userId: '42', email: 'ana@ejemplo.com' }, '15m');
console.log('Token:', token);

try {
  const verified = verifyJwt(token);
  console.log('Verificado:', verified.userId, verified.email);
} catch (err) {
  console.error('Token inválido o expirado:', err);
}

console.log('Decodificado sin verificar:', decodeJwtUnsafe(token));
#<JWT>/