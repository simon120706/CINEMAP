import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const createBooking = asyncHandler(async (req, res) => {
  const { sessionId, row, seat } = req.validated.body;
  const session = await prisma.session.findUnique({ where: { id: sessionId }, include: { hall: true } });
  if (!session) return res.status(404).json({ error: "Сеанс не найден" });
  if (row > session.hall.capacity || seat < 1) {
    return res.status(400).json({ error: "Некорректный номер ряда или места" });
  }
  const booking = await prisma.booking.create({
    data: { userId: req.user.id, sessionId, row, seat },
    include: { session: { include: { movie: true, hall: true } } }
  });
  res.status(201).json(booking);
});

export const myBookings = asyncHandler(async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { userId: req.user.id },
    include: { session: { include: { movie: true, hall: true } } },
    orderBy: { createdAt: "desc" }
  });
  res.json(bookings);
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking) return res.status(404).json({ error: "Бронирование не найдено" });
  if (booking.userId !== req.user.id && req.user.role !== "ADMIN") {
    return res.status(403).json({ error: "Нельзя отменить чужое бронирование" });
  }
  const updated = await prisma.booking.update({ where: { id }, data: { status: "CANCELLED" } });
  res.json(updated);
});
