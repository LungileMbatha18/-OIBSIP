import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { createOneTimeToken, sha256 } from '../utils/tokens.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/mailer.js';

const router = Router();

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72)
  .regex(/[A-Za-z]/, 'Password needs a letter')
  .regex(/\d/, 'Password needs a number');
const email = z.string().trim().toLowerCase().email('Enter a valid email');

async function issueVerification(user) {
  const { raw, hash } = createOneTimeToken();
  user.verifyTokenHash = hash;
  user.verifyTokenExpires = new Date(Date.now() + DAY);
  await user.save();
  await sendVerificationEmail(user, raw);
}

// Public registration ALWAYS creates a normal user. Admins can only be created via the seed script.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = z.object({ name: z.string().trim().min(2).max(80), email, password }).parse(req.body);
    if (await User.exists({ email: body.email })) throw new ApiError(409, 'An account with this email already exists');

    const user = await User.create({
      name: body.name,
      email: body.email,
      password: await bcrypt.hash(body.password, 12),
      role: 'user',
    });
    await issueVerification(user);
    res.status(201).json({ message: 'Account created. Check your inbox to verify your email.' });
  })
);

router.post(
  '/verify-email',
  asyncHandler(async (req, res) => {
    const { token } = z.object({ token: z.string().min(10) }).parse(req.body);
    const user = await User.findOne({
      verifyTokenHash: sha256(token),
      verifyTokenExpires: { $gt: new Date() },
    }).select('+verifyTokenHash +verifyTokenExpires');
    if (!user) throw new ApiError(400, 'This verification link is invalid or has expired');

    user.isVerified = true;
    user.verifyTokenHash = undefined;
    user.verifyTokenExpires = undefined;
    await user.save();
    res.json({ message: 'Email verified. You can sign in now.' });
  })
);

router.post(
  '/resend-verification',
  asyncHandler(async (req, res) => {
    const { email: addr } = z.object({ email }).parse(req.body);
    const user = await User.findOne({ email: addr, role: 'user' });
    if (user && !user.isVerified) await issueVerification(user);
    // Same response either way so the endpoint can't be used to discover accounts.
    res.json({ message: 'If that account needs verification, a new email is on its way.' });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = z.object({ email, password: z.string().min(1) }).parse(req.body);
    const user = await User.findOne({ email: body.email, role: 'user' }).select('+password');
    const ok = user && (await bcrypt.compare(body.password, user.password));
    if (!ok) throw new ApiError(401, 'Incorrect email or password');
    if (!user.isVerified) {
      throw new ApiError(403, 'Please verify your email before signing in', 'EMAIL_NOT_VERIFIED');
    }
    res.json({ token: signToken(user), user: user.toSafeJSON() });
  })
);

router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const { email: addr } = z.object({ email }).parse(req.body);
    const user = await User.findOne({ email: addr, role: 'user' });
    if (user) {
      const { raw, hash } = createOneTimeToken();
      user.resetTokenHash = hash;
      user.resetTokenExpires = new Date(Date.now() + HOUR);
      await user.save();
      await sendPasswordResetEmail(user, raw);
    }
    res.json({ message: 'If an account exists for that email, a reset link has been sent.' });
  })
);

router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const body = z.object({ token: z.string().min(10), password }).parse(req.body);
    const user = await User.findOne({
      resetTokenHash: sha256(body.token),
      resetTokenExpires: { $gt: new Date() },
    }).select('+resetTokenHash +resetTokenExpires +password');
    if (!user) throw new ApiError(400, 'This reset link is invalid or has expired');

    user.password = await bcrypt.hash(body.password, 12);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    user.isVerified = true; // they proved control of the inbox
    await user.save();
    res.json({ message: 'Password updated. You can sign in with your new password.' });
  })
);

router.get('/me', authenticate, (req, res) => res.json({ user: req.user.toSafeJSON() }));

export default router;
