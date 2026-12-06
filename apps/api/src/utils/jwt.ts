import { env, isProduction } from "../lib/env.js";
import { Response } from "express";
import jwt from "jsonwebtoken";

export interface JwtUserPayload {
  userId: string;
  email: string;
}

export interface AccessTokenPayload extends jwt.JwtPayload, JwtUserPayload {}

const getJwtAccessSecret = (): string => {
  const secret = env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new Error("JWT_ACCESS_SECRET environment variable is not defined");
  }
  return secret;
};

export const generateAccessToken = (payload: JwtUserPayload): string => {
  const secret = getJwtAccessSecret();
  const expiresIn = env.ACCESS_TOKEN_EXPIRY as jwt.SignOptions["expiresIn"];

  return jwt.sign(payload, secret, {
    expiresIn,
  });
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const secret = getJwtAccessSecret();
  const decoded = jwt.verify(token, secret);
  return decoded as AccessTokenPayload;
};


export const setRefreshTokenCookie = (res: Response, refreshToken: string) => {
    res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/api/auth', // Only sent on auth routes
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    });

}

export const clearRefreshTokenCookie = (res: Response) => {
    res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/api/auth',
    });
}