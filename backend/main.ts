import express from 'express';
import usersRouter from './routes/users.routes';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware para leer JSON en el body
app.use(express.json());

// Montar el router bajo un prefijo
app.use('/api/users', usersRouter);

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
//this code is't functional, only screch