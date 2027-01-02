import { Router, Request, Response, NextFunction } from 'express';

type Role = 'guest' | 'customer' | 'admin';

interface Post {
  id: string;
  authorId: string;
  title: string;
  content: string;
  isGlobal: boolean;
  deletedAt?: string;
}

interface AuditEntry {
  action: 'UPDATE' | 'DELETE';
  postId: string;
  actorId: string;
  timestamp: string;
  previousData?: Partial<Post>;
}

// Datos simulados en memoria (reemplazar por tu BD / ORM)
const posts: Post[] = [
  {
    id: '1',
    authorId: 'system',
    title: 'Anuncio global',
    content: 'Visible para todos, incluso sin iniciar sesión.',
    isGlobal: true,
  },
  {
    id: '2',
    authorId: 'user-1',
    title: 'Borrador de user-1',
    content: 'Solo user-1 y admin pueden leer esto.',
    isGlobal: false,
  },
];

const auditLog: AuditEntry[] = [];

// Middleware de ejemplo: adjunta usuario desde token/sesión
function attachUser(req: Request, _res: Response, next: NextFunction) {
  const roleHeader = (req.header('x-role') as Role) || 'guest';
  const userIdHeader = req.header('x-user-id') || 'anon';

  (req as Request & { user?: { id: string; role: Role } }).user =
    roleHeader === 'guest'
      ? undefined
      : { id: userIdHeader, role: roleHeader };

  next();
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = (req as Request & { user?: { id: string; role: Role } }).user;
  if (!user) {
    return res.status(401).json({ error: 'Autenticación requerida' });
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = (req as Request & { user?: { id: string; role: Role } }).user;
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Acceso solo para admin' });
  }
  next();
}

const router = Router();
router.use(attachUser);

// R (global + propios CUA + todos admin)
router.get('/', (req: Request, res: Response) => {
  const user = (req as Request & { user?: { id: string; role: Role } }).user;

  if (!user) {
    const publicPosts = posts.filter((p) => p.isGlobal && !p.deletedAt);
    return res.json({ scope: 'global', posts: publicPosts });
  }

  if (user.role === 'admin') {
    return res.json({ scope: 'admin', posts, auditLog });
  }

  // Rol CUA: posts globales + propios no borrados
  const visiblePosts = posts.filter(
    (p) => !p.deletedAt && (p.isGlobal || p.authorId === user.id)
  );
  return res.json({ scope: 'cua', posts: visiblePosts });
});

// C (crear post: CUA o admin)
router.post('/', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string; role: Role } }).user;
  const { title, content, isGlobal = false } = req.body;
  
  const newPost: Post = {
    id: String(posts.length + 1),
    authorId: user.id,
    title,
    content,
    isGlobal: user.role === 'admin' ? Boolean(isGlobal) : false,
  };

  posts.push(newPost);
  res.status(201).json({ message: 'Post subido', post: newPost });
});

// U (actualizar: propio si es CUA, cualquiera si es admin; registra historial)
router.put('/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string; role: Role } }).user;
  const post = posts.find((p) => p.id === req.params.id);

  if (!post || post.deletedAt) {
    return res.status(404).json({ error: 'Post no encontrado' });
  }

  const isOwner = post.authorId === user.id;
  if (user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ error: 'No puedes editar posts de otros' });
  }

  const previousData = { title: post.title, content: post.content };
  post.title = req.body.title ?? post.title;
  post.content = req.body.content ?? post.content;

  auditLog.push({
    action: 'UPDATE',
    postId: post.id,
    actorId: user.id,
    timestamp: new Date().toISOString(),
    previousData,
  });

  res.json({ message: 'Post actualizado', post });
});

// D (eliminar: borrado lógico para que admin conserve trazabilidad)
router.delete('/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { user: { id: string; role: Role } }).user;
  const post = posts.find((p) => p.id === req.params.id);

  if (!post || post.deletedAt) {
    return res.status(404).json({ error: 'Post no encontrado' });
  }

  const isOwner = post.authorId === user.id;
  if (user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ error: 'No puedes borrar posts de otros' });
  }

  post.deletedAt = new Date().toISOString();

  auditLog.push({
    action: 'DELETE',
    postId: post.id,
    actorId: user.id,
    timestamp: post.deletedAt,
    previousData: { title: post.title, content: post.content },
  });

  res.json({ message: 'Post eliminado' });
});

// Ruta exclusiva admin para revisar cambios y eliminaciones
router.get('/audit/logs', requireAuth, requireAdmin, (_req: Request, res: Response) => {
  res.json({ auditLog });
});

export default router;
//this code is't functional, only screch