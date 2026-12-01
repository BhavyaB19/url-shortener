import type { Url } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { buildUrlCacheKey, cacheDel } from "../lib/cache.js";
import { customAlphabet } from "nanoid";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../utils/errors.js";
import { isReservedAlias } from "../utils/reservedAliases.js";

const base58Alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const generateShortCode = customAlphabet(base58Alphabet, 7);

const baseUrl = () => (process.env.BASE_URL || "http://localhost:3001").replace(/\/+$/, "");

export const toUrlResponse = (url: Url & { _count?: { clicks: number } }) => ({
    id: url.id,
    shortCode: url.shortCode,
    shortUrl: `${baseUrl()}/${url.shortCode}`,
    originalUrl: url.originalURL,
    customAlias: url.customAlias,
    expiresAt: url.expiresAt,
    createdAt: url.createdAt,
    clicks: url._count?.clicks ?? 0,
});

interface CreateUrlOptions {
  originalUrl: string;
  userId?: string;
  alias?: string;
  expiresAt?: string;
}

export const createShortUrl = async (
  options: CreateUrlOptions
): Promise<{
  shortCode: string;
  originalUrl: string;
  createdAt: Date;
  expiresAt?: Date | null;
}> => {
  const { originalUrl, userId, alias, expiresAt } = options;

  const parsedExpiresAt = expiresAt ? new Date(expiresAt) : null;
  if (parsedExpiresAt && parsedExpiresAt.getTime() <= Date.now()) {
    throw new BadRequestError("Expiration date must be in the future");
  }

  // Handle custom alias
  if (alias) {
    if (isReservedAlias(alias)) {
      throw new BadRequestError("This alias is reserved and cannot be used");
    }

    const existing = await prisma.url.findFirst({
      where: {
        OR: [{ shortCode: alias }, { customAlias: alias }],
      },
    });

    if (existing) {
      throw new ConflictError("Custom alias is already in use");
    }

    try {
      const createdUrl = await prisma.url.create({
        data: {
          shortCode: alias,
          customAlias: alias,
          originalURL: originalUrl,
          userId: userId ?? null,
          expiresAt: parsedExpiresAt,
        },
      });

      return {
        shortCode: createdUrl.shortCode,
        originalUrl: createdUrl.originalURL,
        createdAt: createdUrl.createdAt,
        expiresAt: createdUrl.expiresAt,
      };
    } catch (error: unknown) {
      if ((error as { code?: string })?.code === "P2002") {
        throw new ConflictError("Custom alias is already in use");
      }
      throw error;
    }
  }

  // Handle generated short code (with retry on collision)
  for (let i = 0; i < 3; i++) {
    const shortCode = generateShortCode();
    const exists = await prisma.url.findUnique({
      where: { shortCode },
    });

    if (!exists) {
      try {
        const createdUrl = await prisma.url.create({
          data: {
            shortCode,
            originalURL: originalUrl,
            userId: userId ?? null,
            expiresAt: parsedExpiresAt,
          },
        });

        return {
          shortCode: createdUrl.shortCode,
          originalUrl: createdUrl.originalURL,
          createdAt: createdUrl.createdAt,
          expiresAt: createdUrl.expiresAt,
        };
      } catch (error: unknown) {
        if ((error as { code?: string })?.code === "P2002") {
          continue;
        }
        throw error;
      }
    }
  }

  throw new Error("Failed to create short URL after multiple attempts");
};

export const getUrlByShortCode = async (shortCode: string) => {
    return prisma.url.findUnique({
        where: { shortCode }
    });
};

export const listUserUrls = async (userId: string, page: number, limit: number) => {
    const skip = (page - 1) * limit
    const [items, total] = await Promise.all([
        prisma.url.findMany({
            where: { userId },
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: { _count: { select: { clicks: true } } },
        }),
        prisma.url.count({ where: { userId } })
    ]);

    return {
        items: items.map(toUrlResponse),
        pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit)
        }
    }
};

export const getUserUrlDetails = async (userId: string, id: string) => {
    const url = await prisma.url.findUnique({
        where: { id },
        include: { _count: { select: { clicks: true } } },
    })  
    if(!url) throw new NotFoundError("URL not found");
    if(url.userId !== userId) throw new ForbiddenError("You do not have permission to access this URL");

    return url;
};

export const deleteUserUrl = async (userId: string, id: string) => {
    const url = await prisma.url.findUnique({
        where: { id }
    })
    if(!url) throw new NotFoundError("URL not found");
    if(url.userId !== userId) throw new ForbiddenError("You do not have permission to access this URL");

    await prisma.url.delete({
        where: { id }
    });
    await cacheDel(buildUrlCacheKey(url.shortCode));

    return { deleted: true };
};

export const updateUserUrl = async (userId: string, id: string, data: { expiresAt?: Date | null }) => {
    const url = await prisma.url.findUnique({
        where: { id }
    });
    if(!url) throw new NotFoundError("URL not found");
    if(url.userId !== userId) throw new ForbiddenError("You do not have permission to access this URL");

    if (data.expiresAt !== undefined && data.expiresAt !== null) {
        if (data.expiresAt.getTime() <= Date.now()) {
            throw new BadRequestError("Expiration date must be in the future");
        }
    }

    const updatedUrl = await prisma.url.update({
        where: { id },
        data: {
            ...(data.expiresAt !== undefined && { expiresAt: data.expiresAt }),
        },
        include: { _count: { select: { clicks: true } } },
    });

    if (data.expiresAt !== undefined) {
        await cacheDel(buildUrlCacheKey(url.shortCode));
    }

    return toUrlResponse(updatedUrl);
};
