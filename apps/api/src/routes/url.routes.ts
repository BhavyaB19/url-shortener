import express from 'express'
import { createUrlController, listUrls, getUrl, deleteUrl, updateUrl } from '../controllers/url.controller.js';
import { optionalAuthenticate, authenticate } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createRateLimiter, byUserOrIp } from '../middlewares/rateLimit.middleware.js';

const router = express.Router();

const createLimiter = createRateLimiter({
    prefix: 'rl:create',
    limit: Number(process.env.RATE_LIMIT_CREATE_MAX) || 10,
    windowSeconds: Number(process.env.RATE_LIMIT_CREATE_WINDOW) || 60,
});
const apiLimiter = createRateLimiter({ prefix: 'rl:api', limit: 30, windowSeconds: 60, keyBy: byUserOrIp });

router.post('/', optionalAuthenticate, createLimiter, asyncHandler(createUrlController));
router.get('/', authenticate, apiLimiter, asyncHandler(listUrls));
router.get('/:id', authenticate, apiLimiter, asyncHandler(getUrl));
router.delete('/:id', authenticate, apiLimiter, asyncHandler(deleteUrl));
router.patch('/:id', authenticate, apiLimiter, asyncHandler(updateUrl));

export default router;