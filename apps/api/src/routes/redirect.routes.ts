import express from "express";
import { redirectController } from "../controllers/url.controller.js";
import { createRateLimiter } from "../middlewares/rateLimit.middleware.js";

const router = express.Router();

const redirectLimiter = createRateLimiter({ prefix: "rl:redirect", limit: 100, windowSeconds: 60 });

// Step 1.6: GET /:shortCode -> 302 redirect
router.get("/:shortCode", redirectLimiter, redirectController);

export default router;
