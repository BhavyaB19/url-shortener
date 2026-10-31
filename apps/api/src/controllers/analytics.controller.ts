import { Request, Response } from "express";
import { getAnalyticsDetail, getAnalyticsSummary } from "../services/analytics.service.js";
import { getUserUrlDetails } from "../services/url.service.js";
import { analyticsQuerySchema } from "../schemas/url.schema.js";

export const getAnalyticsSummaryController = async (req: Request, res: Response) => {
    // Throws 404 / 403 if the URL doesn't exist or belongs to someone else
    const url = await getUserUrlDetails(req.user!.userId, req.params.id as string);
    const summary = await getAnalyticsSummary(url.id);

    return res.status(200).json({
        success: true,
        ...summary,
    });
};

export const getAnalyticsDetailController = async (req: Request, res: Response) => {
    const { days } = analyticsQuerySchema.parse(req.query);
    const url = await getUserUrlDetails(req.user!.userId, req.params.id as string);
    const analytics = await getAnalyticsDetail(url.id, days);

    return res.status(200).json({
        success: true,
        ...analytics,
    });
};
