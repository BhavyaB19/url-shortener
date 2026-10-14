import { prisma } from "../lib/prisma.js"
import { LoginInput, RegisterInput } from "../schemas/auth.schema.js"
import { ConflictError, NotFoundError, UnauthorizedError } from "../utils/errors.js"
import { generateAccessToken } from "../utils/jwt.js"
import { comparePassword, generateOpaqueToken, hashPassword, hashToken } from "../utils/security.js"


export const register = async(input: RegisterInput) => {
    const exisitingUser = await prisma.user.findUnique({
        where: {email: input.email.toLowerCase()}
    })
    if(exisitingUser) {
        throw new ConflictError("User already exists")
    }
    const hashedPassword = await hashPassword(input.password)
    const user = await prisma.user.create({
        data: {
            email: input.email.toLowerCase(),
            passwordHash: hashedPassword
        },
        select: {
            id: true,
            email: true
        }
    })
    const accessToken = generateAccessToken({userId: user.id, email: user.email})
    const refreshToken = generateOpaqueToken()
    const refreshHash = hashToken(refreshToken)
    const refreshExpiry = new Date(Date.now() + Number(process.env.REFRESH_TOKEN_EXPIRY))
    await prisma.refreshToken.create({
        data: {
            tokenHash: refreshHash,
            userId: user.id,
            expiresAt: refreshExpiry
        }
    })
    return {user, accessToken, refreshToken}
}

export const login = async(input: LoginInput) => {
    const user = await prisma.user.findUnique({
        where: {email: input.email.toLowerCase()},
    })
    if(!user) {
        throw new UnauthorizedError("Invalid email or password")
    }
    
    const validPassword = await comparePassword(input.password, user.passwordHash)
    if(!validPassword) {
        throw new UnauthorizedError("Invalid email or password")
    }

    const accessToken = generateAccessToken({userId: user.id, email: user.email})
    const refreshToken = generateOpaqueToken()
    
    const refreshHash = hashToken(refreshToken)
    const refreshExpiry = new Date(Date.now() + Number(process.env.REFRESH_TOKEN_EXPIRY))

    await prisma.refreshToken.create({
        data: {
            tokenHash: refreshHash,
            userId: user.id,
            expiresAt: refreshExpiry
        }
    })

    const sanitizedUser = {
        id: user.id,
        email: user.email,
    }

    return {user: sanitizedUser, accessToken, refreshToken}
}

export const refreshToken = async(oldRefreshToken: string) => {
    if (!oldRefreshToken) {
        throw new UnauthorizedError("Refresh token missing")
    }
    const oldRefreshHash = hashToken(oldRefreshToken)
    const refreshToken = await prisma.refreshToken.findUnique({
        where: {tokenHash: oldRefreshHash}
    })
    if(!refreshToken) {
        throw new UnauthorizedError("Invalid refresh token")
    }
    if(refreshToken.expiresAt < new Date()) {
        throw new UnauthorizedError("Refresh token expired")
    }
    const user = await prisma.user.findUnique({
        where: {id: refreshToken.userId}
    })
    if(!user) {
        throw new UnauthorizedError("Invalid refresh token")
    }
        await prisma.refreshToken.delete({
        where: { tokenHash: oldRefreshHash }
    })
    const accessToken = generateAccessToken({userId: user.id, email: user.email})
    const newRefreshToken = generateOpaqueToken()
    const newRefreshHash = hashToken(newRefreshToken)
    const refreshExpiry = new Date(Date.now() + Number(process.env.REFRESH_TOKEN_EXPIRY))
    await prisma.refreshToken.create({
        data: {
            tokenHash: newRefreshHash,
            userId: user.id,
            expiresAt: refreshExpiry
        }
    })
    return {user, accessToken, newRefreshToken}

}

export const logout = async(refreshToken? : string) => {
    if (refreshToken) {
        await prisma.refreshToken.deleteMany({
            where: {
                tokenHash: hashToken(refreshToken)
            }
        })
    }
    return {message: "User logged out successfully"}
}

export const getMe = async(userId: string) => {
    const user = await prisma.user.findUnique({
        where: {id: userId},
        select: {
            id: true,
            email: true
        }
    })
    if(!user) {
        throw new NotFoundError("User not found")
    }
    return user
}