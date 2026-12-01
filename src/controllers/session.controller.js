import { prisma } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await prisma.session.findMany({
    where: req.query.movieId ? { movieId: Number(req.query.movieId) } : {},
    include: { movie: true, hall: true },
    orderBy: { startsAt: "asc" }
  });

  res.json(sessions);
});

export const getSession = asyncHandler(async (req, res) => {
  const session = await prisma.session.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      movie: true,
      hall: true,
      bookings: {
        select: { row: true, seat: true, status: true }
      }
    }
  });

  if (!session) {
    return res.status(404).json({ error: "Сеанс не найден" });
  }

  res.json(session);
});

export const createSession = asyncHandler(async (req, res) => {
  const data = req.validated.body;

  const [movie, hall] = await Promise.all([
    prisma.movie.findUnique({ where: { id: data.movieId } }),
    prisma.hall.findUnique({ where: { id: data.hallId } })
  ]);

  if (!movie || !hall) {
    return res.status(400).json({
      error: "Указан несуществующий фильм или кинозал"
    });
  }

  const session = await prisma.session.create({
    data: {
      ...data,
      startsAt: new Date(data.startsAt)
    }
  });

  res.status(201).json(session);
});

export const updateSession = asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.id);
  const data = req.validated.body;

  const existingSession = await prisma.session.findUnique({
    where: { id: sessionId }
  });

  if (!existingSession) {
    return res.status(404).json({ error: "Сеанс не найден" });
  }

  const bookingsCount = await prisma.booking.count({
    where: { sessionId }
  });

  if (bookingsCount > 0) {
    return res.status(409).json({
      error: "Нельзя редактировать сеанс, на который уже есть бронирования"
    });
  }

  const [movie, hall] = await Promise.all([
    prisma.movie.findUnique({ where: { id: data.movieId } }),
    prisma.hall.findUnique({ where: { id: data.hallId } })
  ]);

  if (!movie || !hall) {
    return res.status(400).json({
      error: "Указан несуществующий фильм или кинозал"
    });
  }

  const updatedSession = await prisma.session.update({
    where: { id: sessionId },
    data: {
      ...data,
      startsAt: new Date(data.startsAt)
    },
    include: {
      movie: true,
      hall: true
    }
  });

  res.json(updatedSession);
});

export const deleteSession = asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.id);

  const bookings = await prisma.booking.count({
    where: { sessionId }
  });

  if (bookings) {
    return res.status(409).json({
      error: "Нельзя удалить сеанс с бронированиями"
    });
  }

  await prisma.session.delete({
    where: { id: sessionId }
  });

  res.json({ message: "Сеанс удалён" });
});