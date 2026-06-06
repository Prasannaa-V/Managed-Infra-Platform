import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { createUser, getUserByEmail } from '@mip/db';
import { logger, ValidationError } from '@mip/utils';
import { signToken } from '../middleware/auth';
import crypto from 'crypto';

const BCRYPT_ROUNDS = 12;

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number';
  return null;
}

export async function registerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password, username } = req.body as {
      email?: string;
      password?: string;
      username?: string;
    };

    if (!email || !password || !username) {
      throw new ValidationError('email, password, and username are required');
    }
    if (!validateEmail(email)) {
      throw new ValidationError('Invalid email address');
    }
    const pwError = validatePassword(password);
    if (pwError) {
      throw new ValidationError(pwError);
    }
    if (username.length < 3 || username.length > 30) {
      throw new ValidationError('Username must be between 3 and 30 characters');
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      throw new ValidationError('Username may only contain letters, numbers, underscores, and hyphens');
    }

    // Check if email already exists
    const existing = await getUserByEmail(email.toLowerCase());
    if (existing) {
      res.status(409).json({
        success: false,
        error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists' },
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;

    const user = await createUser({
      id: userId,
      email: email.toLowerCase(),
      username,
      passwordHash,
    });

    if (!user) {
      res.status(409).json({
        success: false,
        error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists' },
      });
      return;
    }

    const token = signToken({ userId: user.id, email: user.email, username: user.username });

    logger.info('User registered', { userId: user.id, email: user.email });

    res.status(201).json({
      success: true,
      data: {
        token,
        user: { id: user.id, email: user.email, username: user.username },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function loginHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      throw new ValidationError('email and password are required');
    }

    const user = await getUserByEmail(email.toLowerCase());

    // Constant-time failure path — don't reveal whether user exists
    const dummyHash = '$2a$12$dummyhashforinvaliduserlookup000000000000000000000000';
    const passwordHash = user?.password_hash ?? dummyHash;
    const isValid = await bcrypt.compare(password, passwordHash);

    if (!user || !isValid) {
      res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      });
      return;
    }

    const token = signToken({ userId: user.id, email: user.email, username: user.username });

    logger.info('User logged in', { userId: user.id });

    res.json({
      success: true,
      data: {
        token,
        user: { id: user.id, email: user.email, username: user.username },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function meHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: req.user,
    });
  } catch (error) {
    next(error);
  }
}
