import { Router, Request, Response, NextFunction } from 'express';
import {
  pgTable,
  text,
  integer,
  timestamp,
  uuid,
  QueryBuilder,
} from 'drizzle-orm/pg-core';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { hash_pw, if_pw, signJwt, verifyJwt } from 'criptography';
import db from 'database';

export const qb = new QueryBuilder();
const router = Router();

export const user = pgTable('user', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  role: text('role').$type<'admin' | 'customer'>().default('customer').notNull(),
  warningsCount: integer('warnings_count').default(0).notNull(),
  lastWarningReason: text('last_warning_reason'),
  bannedUntil: timestamp('banned_until'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

type Role = 'admin' | 'customer';

interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Middleware: verifica JWT y bloquea cuentas con baneo temporal activo
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.header('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Token requerido' });
  }

  try {
    const payload = (await verifyJwt(token)) as AuthUser;
    const [current] = await db
      .select({
        id: user.id,
        role: user.role,
        bannedUntil: user.bannedUntil,
      })
      .from(user)
      .where(eq(user.id, payload.id));

    if (!current) {
      return res.status(401).json({ error: 'Usuario no válido' });
    }

    if (current.bannedUntil && new Date(current.bannedUntil) > new Date()) {
      return res.status(403).json({
        error: 'Cuenta suspendida temporalmente',
        bannedUntil: current.bannedUntil,
      });
    }

    req.user = { id: current.id, role: current.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Acceso restringido a admin' });
  }
  next();
}

// 1. Crear usuario <global>
router.post('/', async (req: Request, res: Response) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }

  const passwordHash = await hash_pw(password);
  const newId = uuidv4();

  const [created] = await db
    .insert(user)
    .values({
      id: newId,
      name,
      email,
      password: passwordHash,
      role: 'customer', // Siempre customer en registro público
    })
    .returning({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    });

  return res.status(201).json({ message: 'Usuario creado', user: created });
});

// Login helper para obtener JWT
router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const [found] = await db.select().from(user).where(eq(user.email, email));

  if (!found || !(await if_pw(password, found.password))) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  const token = await signJwt({ id: found.id, role: found.role });
  return res.json({ token });
});

// 2. Ver todos los usuarios <admin>
router.get('/', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  const users = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      warningsCount: user.warningsCount,
      lastWarningReason: user.lastWarningReason,
      bannedUntil: user.bannedUntil,
      createdAt: user.createdAt,
    })
    .from(user);

  return res.json({ users });
});

// 3. Ver usuario actual <CUA>
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  const [me] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      warningsCount: user.warningsCount,
      lastWarningReason: user.lastWarningReason,
      bannedUntil: user.bannedUntil,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    })
    .from(user)
    .where(eq(user.id, req.user!.id));

  if (!me) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  return res.json({ user: me });
});

// 4. Modificar usuario actual <CUA>
router.patch('/me', requireAuth, async (req: Request, res: Response) => {
  const { name, password } = req.body;
  const updates: Partial<typeof user.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (name) updates.name = name;
  if (password) updates.password = await hash_pw(password);

  const [updated] = await db
    .update(user)
    .set(updates)
    .where(eq(user.id, req.user!.id))
    .returning({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      updatedAt: user.updatedAt,
    });

  return res.json({ message: 'Perfil actualizado', user: updated });
});

// 5. Eliminar usuario actual <CUA>
router.delete('/me', requireAuth, async (req: Request, res: Response) => {
  const [deleted] = await db
    .delete(user)
    .where(eq(user.id, req.user!.id))
    .returning({ id: user.id });

  if (!deleted) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  return res.json({ message: 'Cuenta eliminada', id: deleted.id });
});

// 6. Eliminar cualquier usuario <admin>
router.delete('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const [deleted] = await db
    .delete(user)
    .where(eq(user.id, req.params.id))
    .returning({ id: user.id });

  if (!deleted) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  return res.json({ message: 'Usuario eliminado por admin', id: deleted.id });
});

// 7. Advertir a cualquier usuario <admin>
router.post('/:id/warn', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { reason } = req.body;
  if (!reason) {
    return res.status(400).json({ error: 'El motivo de la advertencia es obligatorio' });
  }

  const [target] = await db.select().from(user).where(eq(user.id, req.params.id));
  if (!target) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  const [updated] = await db
    .update(user)
    .set({
      warningsCount: target.warningsCount + 1,
      lastWarningReason: reason,
      updatedAt: new Date(),
    })
    .where(eq(user.id, req.params.id))
    .returning({
      id: user.id,
      warningsCount: user.warningsCount,
      lastWarningReason: user.lastWarningReason,
    });

  return res.json({ message: 'Advertencia registrada', user: updated });
});

// 8. Banear temporalmente a cualquier usuario <admin> <temporary>
router.post('/:id/ban', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { durationHours } = req.body;
  const hours = Number(durationHours);

  if (!hours || hours <= 0) {
    return res.status(400).json({ error: 'Indica durationHours mayor a 0' });
  }

  const bannedUntil = new Date(Date.now() + hours * 60 * 60 * 1000);

  const [updated] = await db
    .update(user)
    .set({
      bannedUntil,
      updatedAt: new Date(),
    })
    .where(eq(user.id, req.params.id))
    .returning({
      id: user.id,
      bannedUntil: user.bannedUntil,
    });

  if (!updated) {
    return res.status(404).json({ error: 'Usuario no encontrado' });
  }

  return res.json({ message: 'Baneo temporal aplicado', user: updated });
});

export default router;