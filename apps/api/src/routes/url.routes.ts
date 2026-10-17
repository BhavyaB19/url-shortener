import express from 'express'
import { createUrlController, listUrls, getUrl, deleteUrl, updateUrl } from '../controllers/url.controller.js';
import { optionalAuthenticate, authenticate } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();

router.post('/', optionalAuthenticate, asyncHandler(createUrlController));
router.get('/', authenticate, asyncHandler(listUrls));
router.get('/:id', authenticate, asyncHandler(getUrl));
router.delete('/:id', authenticate, asyncHandler(deleteUrl));
router.patch('/:id', authenticate, asyncHandler(updateUrl));

export default router;