import "express";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      organizationId?: string;
      userId?: string;
      apiKeyId?: string;
    }
  }
}

export {};
