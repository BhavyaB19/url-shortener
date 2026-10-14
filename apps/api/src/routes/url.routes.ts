import express from 'express'
import { createUrlController } from '../controllers/url.controller.js';
import { optionalAuthenticate } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();

router.post('/', optionalAuthenticate, asyncHandler(createUrlController));

export default router;