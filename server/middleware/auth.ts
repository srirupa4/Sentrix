import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../types';
import { firestoreService } from '../services/firestoreService';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    displayName: string;
    email: string;
    role: UserRole;
  };
}

export const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const userId = (req.headers['x-user-id'] as string) || 'usr-admin-01'; // Default to admin in demo mode if unprovided
  const roleHeader = req.headers['x-user-role'] as UserRole | undefined;

  try {
    const user = await firestoreService.getUserById(userId);
    if (user) {
      req.user = {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        role: roleHeader || user.role,
      };
      return next();
    }

    // Fallback default operator if ID not found
    req.user = {
      uid: 'usr-op-01',
      displayName: 'Officer Marcus Vance',
      email: 'm.vance@safegrid.gov',
      role: roleHeader || 'operator',
    };
    next();
  } catch (e) {
    res.status(401).json({ error: 'Authentication failed', details: String(e) });
  }
};

export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized: User authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden: Insufficient privileges for this operation.',
        requiredRoles: allowedRoles,
        userRole: req.user.role,
      });
    }

    next();
  };
};
