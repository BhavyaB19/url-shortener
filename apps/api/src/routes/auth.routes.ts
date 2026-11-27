import express from "express";
import { register, login, refresh, logout, getMe } from "../controllers/auth.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { createRateLimiter } from "../middlewares/rateLimit.middleware.js";

const router = express.Router();

const authLimiter = createRateLimiter({ prefix: "rl:auth", limit: 5, windowSeconds: 60 });
const refreshLimiter = createRateLimiter({ prefix: "rl:refresh", limit: 30, windowSeconds: 60 });

router.post('/register', authLimiter, asyncHandler(register));
router.post('/login', authLimiter, asyncHandler(login));
router.post('/refresh', refreshLimiter, asyncHandler(refresh));
router.post('/logout', asyncHandler(logout));
router.get('/me', authenticate, asyncHandler(getMe));

export default router;