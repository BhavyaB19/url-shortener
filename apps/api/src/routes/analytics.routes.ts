import express from 'express'
import { getAnalyticsDetailController, getAnalyticsSummaryController } from '../controllers/analytics.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createRateLimiter, byUserOrIp } from '../middlewares/rateLimit.middleware.js';

const router = express.Router();

const analyticsLimiter = createRateLimiter({ prefix: 'rl:analytics', limit: 30, windowSeconds: 60, keyBy: byUserOrIp });

router.get('/:id/analytics', authenticate, analyticsLimiter, asyncHandler(getAnalyticsDetailController));
router.get('/:id/analytics/summary', authenticate, analyticsLimiter, asyncHandler(getAnalyticsSummaryController));

export default router;
