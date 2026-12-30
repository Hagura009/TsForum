import { Router, Request, Response } from 'express';
import { integer, pgTable, varchar,pgView, serial, text, timestamp } from "drizzle-orm/pg-core";
import { eq } from "drizzle-orm";

const qb = new QueryBuilder();
const router = Router
//promt conditional: auth and rols in critical actions
// current user auth = CUA

//create users <global>

//show global users <admin>

// show current user <CUA>

//delete current user <CUA>

//delete any user <admin>

//advert any user <admin>

// ban any user <admin> <temporary>

// modify current user <CUA>

export const user = pgTable("user", {
  id: UUID(),
  name: text(),
  email: text(),
  password: text(),
  role: text().$type<"admin" | "customer">(),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

// this code nor is functional, is a bit screch/prompt 