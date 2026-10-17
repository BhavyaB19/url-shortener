import { prisma } from "../lib/prisma.js";
import { customAlphabet } from "nanoid";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";

const base58Alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const generateShortCode = customAlphabet(base58Alphabet, 7);

interface CreateUrlOptions {
  originalUrl: string;
  userId?: string;
}


export const createShortUrl = async (options: CreateUrlOptions): Promise<{shortCode: string, originalUrl: string, createdAt: Date}> => {
    const { originalUrl, userId } = options;

    for(let i = 0; i < 3; i++) {
        const shortCode = generateShortCode();
        const exists = await prisma.url.findUnique({
            where: { shortCode }
        });
        if(!exists) {
            const createdUrl = await prisma.url.create({
                data: {
                    shortCode,
                    originalURL: originalUrl,
                    userId: userId ?? null,
                    createdAt: new Date(),
                    updatedAt: new Date()
                }
            });
            return { shortCode, originalUrl, createdAt: createdUrl.createdAt };
        }
    }

    throw new Error("Failed to create short URL");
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
            orderBy: { createdAt: 'desc' }
        }),
        prisma.url.count({ where: { userId } })
    ]);

    return {
        items,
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
        where: { id }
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

    return { deleted: true };
};

export const updateUserUrl = async (userId: string, id: string, data: { expiresAt?: Date | null }) => {
    const url = await prisma.url.findUnique({
        where: { id }
    })
    if(!url) throw new NotFoundError("URL not found");
    if(url.userId !== userId) throw new ForbiddenError("You do not have permission to access this URL");

    const updatedUrl = await prisma.url.update({
        where: { id },
        data
    });

    return updatedUrl;
}
