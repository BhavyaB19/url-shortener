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

// Keyed hash: a plain SHA-256 of an IP can be reversed by hashing all ~4B IPv4 addresses.
// Same IP + same secret = same hash, so unique visitors can still be counted.
export const hashIp = (ip: string): string => {
  const secret = process.env.IP_HASH_SECRET;
  if (!secret) throw new Error("IP_HASH_SECRET is not set");
  return crypto.createHmac("sha256", secret).update(ip).digest("hex");
};