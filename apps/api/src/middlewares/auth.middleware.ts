import { NextFunction, Response, Request } from "express";
import jwt from "jsonwebtoken";
import { UnauthorizedError } from "../utils/errors.js";
import { verifyAccessToken } from "../utils/jwt.js";


export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new UnauthorizedError("Auth token is missing or invalid")
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
        throw new UnauthorizedError("Auth token is missing")
    }
    try {
        const decodedToken = verifyAccessToken(token);
        req.user = {
            userId: decodedToken.userId,
            email: decodedToken.email
        }
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw new UnauthorizedError("Auth token has expired")
        }
        throw new UnauthorizedError("Auth token is invalid")
    }

    next();
}

export const optionalAuthenticate = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return next()
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
        return next()
    }
    try {
        const decodedToken = verifyAccessToken(token);
        req.user = {
            userId: decodedToken.userId,
            email: decodedToken.email
        }
    } catch {
        return next()
    }

    next();
}