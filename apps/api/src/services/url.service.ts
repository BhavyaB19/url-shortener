import { prisma } from "../lib/prisma.js";
import { customAlphabet } from "nanoid";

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