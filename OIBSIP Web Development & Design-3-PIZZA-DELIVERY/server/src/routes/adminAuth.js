import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { signToken } from '../middleware/auth.js';

const router = Router();

// Separate endpoint from user login: only accounts with role "admin" can authenticate here,
// and the user login endpoint refuses admins. There is no admin registration route at all.
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = z
      .object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) })
      .parse(req.body);
    const admin = await User.findOne({ email: body.email, role: 'admin' }).select('+password');
    const ok = admin && (await bcrypt.compare(body.password, admin.password));
    if (!ok) throw new ApiError(401, 'Incorrect admin credentials');
    res.json({ token: signToken(admin), user: admin.toSafeJSON() });
  })
);

export default router;
