import { genSalt, hash, compare } from 'bcrypt-ts';
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';

export interface AuthTokenPayload extends JwtPayload {
  userId: string;
  email: string;
  role: 'admin' | 'customer';
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET no está configurado o es demasiado corto');
  }
  return secret;
}

export async function hash_pw(pw: string): Promise<string> {
  if (!pw) {
    throw new Error('La contraseña no puede estar vacía');
  }
  const salt = await genSalt(10);
  return hash(pw, salt);
}

export async function if_pw(source: string, targetHash: string): Promise<boolean> {
  if (!source || !targetHash) {
    return false;
  }
  return compare(source, targetHash);
}

export function signJwt(
  payload: { userId: string; email: string; role: 'admin' | 'customer' },
  expiresIn: SignOptions['expiresIn'] = '1h'
): string {
  const secret = getJwtSecret();
  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    expiresIn,
  });
}

export function verifyJwt(token: string): AuthTokenPayload {
  const secret = getJwtSecret();
  const decoded = jwt.verify(token, secret, {
    algorithms: ['HS256'],
  });

  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Payload inesperado en el JWT');
  }

  const data = decoded as Partial<AuthTokenPayload>;
  if (!data.userId || !data.email || !data.role) {
    throw new Error('Faltan campos obligatorios en el payload del JWT');
  }

  return data as AuthTokenPayload;
}

export function decodeJwtUnsafe(token: string): AuthTokenPayload | null {
  const decoded = jwt.decode(token);
  if (typeof decoded !== 'object' || decoded === null) {
    return null;
  }
  return decoded as AuthTokenPayload;
}