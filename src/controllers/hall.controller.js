import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
export const listHalls = asyncHandler(async (req, res) => res.json(await prisma.hall.findMany({ orderBy: { id: "asc" } })));
export const getHall = asyncHandler(async (req, res) => {
  const hall = await prisma.hall.findUnique({ where: { id: Number(req.params.id) }, include: { sessions: true } });
  if (!hall) return res.status(404).json({ error: "Кинозал не найден" });
  res.json(hall);
});
export const createHall = asyncHandler(async (req, res) => res.status(201).json(await prisma.hall.create({ data: req.validated.body })));
export const updateHall = asyncHandler(async (req, res) => res.json(await prisma.hall.update({ where: { id: Number(req.params.id) }, data: req.body })));
export const deleteHall = asyncHandler(async (req, res) => {
  const count = await prisma.session.count({ where: { hallId: Number(req.params.id) } });
  if (count) return res.status(409).json({ error: "Нельзя удалить зал, у которого есть сеансы" });
  await prisma.hall.delete({ where: { id: Number(req.params.id) } });
  res.json({ message: "Кинозал удалён" });
});
