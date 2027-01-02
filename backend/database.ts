import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres';

export const db = drizzle(process.env.DATABASE_URL!);
//this code is't functional, only screch