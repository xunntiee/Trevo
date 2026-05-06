import "express";
import type { AccessContext } from "../lib/access-control";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      organizationId?: string;
      userId?: string;
      apiKeyId?: string;
      accessContext?: AccessContext;
    }
  }
}

export {};
