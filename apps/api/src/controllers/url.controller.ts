import { createShortUrl, getUrlByShortCode, listUserUrls, getUserUrlDetails, deleteUserUrl, updateUserUrl, toUrlResponse } from "../services/url.service.js";
import { createUrlSchema, updateUrlSchema, listUrlQuerySchema} from "../schemas/url.schema.js";
import { BadRequestError, NotFoundError, GoneError } from "../utils/errors.js";
import { buildUrlCacheKey, cacheDel, cacheGet, cacheSet, getUrlCacheTtl, type CachedUrl } from "../lib/cache.js";
import { enqueueClick } from "../queues/click.queue.js";
import { hashIp } from "../utils/security.js";
import { logger } from "../lib/logger.js";
import { Request, Response } from "express";

export const createUrlController = async (req: Request, res: Response) => {
    const { originalUrl, alias, expiresAt } = createUrlSchema.parse(req.body);
    const result = await createShortUrl({
        originalUrl,
        userId: req.user?.userId,
        alias,
        expiresAt,
    });
    const baseUrl = (process.env.BASE_URL || 'http://localhost:3001').replace(/\/+$/, '');
    const shortUrl = `${baseUrl}/${result.shortCode}`;
    return res.status(201).json({
        success: true,
        shortCode: result.shortCode,
        shortUrl: shortUrl,
        originalUrl: result.originalUrl,
        createdAt: result.createdAt,
        expiresAt: result.expiresAt,
    });
};

export const redirectController = async (req: Request, res: Response) => {
    const { shortCode } = req.params;

    if (!shortCode || typeof shortCode !== "string") {
        throw new BadRequestError("Short code is required");
    }

    const cacheKey = buildUrlCacheKey(shortCode);
    const cached = await cacheGet<CachedUrl>(cacheKey);

    if (cached?.id) {
        if (cached.expiresAt && new Date(cached.expiresAt) < new Date()) {
            await cacheDel(cacheKey);
            throw new GoneError("Short URL has expired");
        }

        res.setHeader("X-Cache", "HIT");
        res.redirect(302, cached.originalUrl);
        trackClick(req, cached.id);
        return;
    }

    const url = await getUrlByShortCode(shortCode);

    if (!url) {
        throw new NotFoundError("Short URL not found");
    }

    if (url.expiresAt && url.expiresAt < new Date()) {
        throw new GoneError("Short URL has expired");
    }

    // Fire-and-forget: don't make the redirect wait on the cache write
    void cacheSet<CachedUrl>(
        cacheKey,
        { id: url.id, originalUrl: url.originalURL, expiresAt: url.expiresAt?.toISOString() ?? null },
        getUrlCacheTtl(url.expiresAt),
    );

    res.setHeader("X-Cache", "MISS");
    res.redirect(302, url.originalURL);
    trackClick(req, url.id);
};

// Fire-and-forget: runs after the redirect is sent, and analytics failures never reach the user
const trackClick = (req: Request, urlId: string) => {
    try {
        void enqueueClick({
            urlId,
            clickedAt: new Date().toISOString(),
            referrer: req.get("referer") ?? null,
            userAgent: req.get("user-agent") ?? null,
            ipHash: req.ip ? hashIp(req.ip) : null,
        });
    } catch (error) {
        logger.warn({ err: error, urlId }, "Failed to track click");
    }
};

export const listUrls = async (req: Request, res: Response) => {
    const { page, limit } = listUrlQuerySchema.parse(req.query);
    const result = await listUserUrls(req.user!.userId, page, limit);

    return res.status(200).json({
        success: true,
        ...result,
    });
};

export const getUrl = async (req: Request, res: Response) => {
    const url = await getUserUrlDetails(req.user!.userId, req.params.id as string);

    return res.status(200).json({
        success: true,
        url: toUrlResponse(url),
    });
};

export const deleteUrl = async (req: Request, res: Response) => {
    await deleteUserUrl(req.user!.userId, req.params.id as string);

    return res.status(200).json({
        success: true,
        message: "URL deleted successfully",
    });
};

export const updateUrl = async (req: Request, res: Response) => {
    const { expiresAt } = updateUrlSchema.parse(req.body);
    const updatedUrl = await updateUserUrl(req.user!.userId, req.params.id as string, {
        expiresAt: expiresAt !== undefined ? (expiresAt ? new Date(expiresAt) : null) : undefined,
    });

    return res.status(200).json({
        success: true,
        url: updatedUrl,
        message: "URL updated successfully",
    });
};