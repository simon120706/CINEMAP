import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/httpError.js";

export async function register({ name, email, password }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new HttpError(409, "Пользователь с таким email уже существует");

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role: "USER" },
    select: { id: true, name: true, email: true, role: true, createdAt: true }
  });
  return user;
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await argon2.verify(user.passwordHash, password))) {
    throw new HttpError(401, "Неверный email или пароль");
  }

  const accessToken = jwt.sign(
    { sub: String(user.id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
  );
  return {
    accessToken,
    tokenType: "Bearer",
    expiresIn: "2h",
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  };
}
