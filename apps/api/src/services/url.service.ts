import { prisma } from "../lib/prisma.js";
import { customAlphabet } from "nanoid";

const base58Alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const generateShortCode = customAlphabet(base58Alphabet, 7);

export const createShortUrl = async (originalUrl: string) : Promise<{shortCode: string, originalUrl: string, createdAt: Date}> => {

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