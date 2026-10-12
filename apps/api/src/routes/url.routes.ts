import express from 'express'
import { createUrlController } from '../controllers/url.controller.js';

const router = express.Router();

router.post('/', createUrlController);

export default router;