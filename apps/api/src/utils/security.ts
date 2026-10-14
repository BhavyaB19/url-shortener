import bcrypt from "bcryptjs";
import crypto from "crypto";

export const hashPassword = (password: string): Promise<string> => {
  const rounds = Number(process.env.BCRYPT_ROUNDS) || 12;
  return bcrypt.hash(password, rounds);
};

export const comparePassword = (password: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};

export const generateOpaqueToken = (): string => {
  const randomBytes = crypto.randomBytes(32);
  return randomBytes.toString("hex");
};

export const hashToken = (token: string): string => {
  return crypto.createHash("sha256").update(token).digest("hex");
};