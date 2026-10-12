import express from "express";
import { redirectController } from "../controllers/url.controller.js";

const router = express.Router();

// Step 1.6: GET /:shortCode -> 302 redirect
router.get("/:shortCode", redirectController);

export default router;
