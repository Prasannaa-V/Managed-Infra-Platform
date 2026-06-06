import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '@mip/utils';

const JWT_SECRET = process.env.JWT_SECRET || 'mip-dev-jwt-secret-change-in-prod';

export interface JwtPayload {
  userId: string;
  email: string;
  username: string;
}

// Extend the Express Request type so handlers can access req.user
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

/**
 * Express middleware that validates the Authorization: Bearer <token> header.
 * Attaches the decoded payload to req.user.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const authHeader = req.header('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authorization header is required' },
      });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifyToken(token);
    req.user = payload;
    next();
  } catch (err) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' },
    });
  }
}

/**
 * Optional auth — attaches req.user if a valid token is present, but does not
 * reject the request if no token is provided. Useful for public endpoints that
 * optionally benefit from user context.
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice('Bearer '.length).trim();
      req.user = verifyToken(token);
    } catch {
      // ignore invalid tokens in optional mode
    }
  }
  next();
}
