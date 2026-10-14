import { NextFunction, Request, Response } from "express";
import { register as authRegister, login as authLogin, refreshToken as authRefresh, logout as authLogout, getMe as authGetMe } from "../services/auth.service.js"
import { setRefreshTokenCookie, clearRefreshTokenCookie } from "../utils/jwt.js"
import { UnauthorizedError } from "../utils/errors.js";
import { registerSchema, loginSchema } from "../schemas/auth.schema.js";


export const register = async(req: Request, res: Response, next: NextFunction) => {    
    const input = registerSchema.parse(req.body)
    const result = await authRegister(input)
    setRefreshTokenCookie(res, result.refreshToken)
    return res.status(201).json({
        user: result.user,
        accessToken: result.accessToken,
        message: "User registered successfully"
    })    
}

export const login = async(req: Request, res: Response, next: NextFunction) => {   
    const input = loginSchema.parse(req.body)
    const result = await authLogin(input)
    setRefreshTokenCookie(res, result.refreshToken)
    return res.status(200).json({
        user: result.user,
        accessToken: result.accessToken,
        message: "User logged in successfully"
    })
}

export const refresh = async(req: Request, res: Response, next: NextFunction) => {   
    const oldRefreshToken = req.cookies.refreshToken
    const result = await authRefresh(oldRefreshToken)
    setRefreshTokenCookie(res, result.newRefreshToken)
    return res.status(200).json({
        user: result.user,
        accessToken: result.accessToken,
        message: "Token refreshed successfully"
    })    
}

export const logout = async(req: Request, res: Response, next: NextFunction) => {
    const refreshToken = req.cookies.refreshToken
    await authLogout(refreshToken)
    clearRefreshTokenCookie(res)
    return res.status(200).json({
        message: "User logged out successfully"
    })    
}

export const getMe = async(req: Request, res: Response, next: NextFunction) => {    
    if (!req.user) {
        throw new UnauthorizedError("User not found")
    }
    const user = await authGetMe(req.user.userId)
    return res.status(200).json({
        user,
        message: "User fetched successfully"
    })  
}