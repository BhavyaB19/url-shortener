import { createShortUrl, getUrlByShortCode } from "../services/url.service.js";
import { createUrlSchema } from "../schemas/url.schema.js";
import { badRequestError, notFoundError, goneError } from "../utils/errors.js";
import { Request, Response } from "express";

export const createUrlController = async (req: Request, res: Response) => {
    const { originalUrl } = createUrlSchema.parse(req.body);
    const result = await createShortUrl({originalUrl, userId: req.user?.userId});
    const baseUrl = (process.env.BASE_URL || 'http://localhost:3001').replace(/\/+$/, '');
    const shortUrl = `${baseUrl}/${result.shortCode}`;
    return res.status(201).json({
        success: true,
        shortCode: result.shortCode,
        shortUrl: shortUrl,
        originalUrl: result.originalUrl,
        createdAt: result.createdAt
    });
};

export const redirectController = async (req: Request, res: Response) => {
    const { shortCode } = req.params;

    if (!shortCode || typeof shortCode !== "string") {
        throw badRequestError("Short code is required");
    }

    const url = await getUrlByShortCode(shortCode);

    if (!url) {
        throw notFoundError("Short URL not found");
    }

    if (url.expiresAt && url.expiresAt < new Date()) {
        throw goneError("Short URL has expired");
    }

    return res.redirect(302, url.originalURL);
};