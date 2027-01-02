import express from 'express';
import user_router from './users';
import posts_router from './posts';

const app = express();

// Necesario para leer JSON en req.body (POST, PUT, PATCH)
app.use(express.json());

// Monta los routers bajo sus rutas base
app.use('/users', user_router);
app.use('/posts', posts_router);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor escuchando en http://localhost:${PORT}`);
});