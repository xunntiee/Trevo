import { auth } from "../lib/auth";
import { toNodeHandler } from "better-auth/node";
import type { Request, Response } from "express";

export const authHandler = async (req: Request, res: Response) => {
  return toNodeHandler(auth)(req, res);
};
