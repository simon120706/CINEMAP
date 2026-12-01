import * as authService from "../services/auth.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.validated.body);
  res.status(201).json({ message: "Аккаунт создан", user });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.validated.body);
  res.status(200).json(result);
});

export const me = (req, res) => res.status(200).json({ user: req.user });
