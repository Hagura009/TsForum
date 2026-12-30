import { Router, Request, Response } from 'express';

//CRUD POsts:
//CRUD self <CUA>
// R <global>
// RUD other <admin>

//CUA scope---->
// Read CU posts
// Update CU posts (admins can see your update an legacy post)
//Delete CU post (admins can see)
//read Gloval posts, but cannot read outhers CU

//gloval scope --->
//admins , users and nor users can read the glovals menssages

//admin scope -->
// total access in the system
const router = Router();

router.get('/', (req: Request, res: Response) => {
  res.json({ message: 'Lista de posts' });
});

router.post('/', (req: Request, res: Response) => {
  res.status(201).json({ message: 'post subido' });
});

export default router;
//this code is't functional, only screch