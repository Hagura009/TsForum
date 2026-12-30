
import { genSaltSync, hashSync ,compareSync,hash,genSalt,compare} from "bcrypt-ts";
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken'; 

export function hash_pw(pw:string){
 const salt = await genSalt(10);
const result = await hash("B4c0//", salt);
return result = result
};

export function if_pw(source:string,target:any){
    const result=compareSync(source, target);
    return result;
};

interface AuthTokenPayload extends JwtPayload {
  userId: string;
  email: string;
}

const SECRET: jwt.Secret =
  process.env.JWT_SECRET;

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

//this code is't functional, only screch