
import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.get("/overview", async (req, res, next) => {
  try {
    const [
      movies,
      halls,
      sessions,
      users,
      bookings,
      confirmedBookings
    ] = await Promise.all([
      prisma.movie.count(),
      prisma.hall.count(),
      prisma.session.count(),
      prisma.user.count(),
      prisma.booking.count(),
      prisma.booking.findMany({
        where: { status: "CONFIRMED" },
        select: {
          session: {
            select: { price: true }
          }
        }
      })
    ]);

    const revenue = confirmedBookings.reduce(
      (total, booking) => total + Number(booking.session.price),
      0
    );

    res.json({
      movies,
      halls,
      sessions,
      users,
      bookings,
      revenue
    });
  } catch (error) {
    next(error);
  }
});

export default router;
