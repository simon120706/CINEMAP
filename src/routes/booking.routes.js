
import { Router } from "express";
import * as c from "../controllers/booking.controller.js";
import { prisma } from "../config/prisma.js";
import {
  requireAuth,
  requireRole
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { bookingSchema } from "../schemas/index.js";

const router = Router();

router.use(requireAuth);

router.get("/admin/all", requireRole("ADMIN"), async (req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        session: {
          include: {
            movie: true,
            hall: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 100
    });

    res.json(bookings);
  } catch (error) {
    next(error);
  }
});

router.post("/", validate(bookingSchema), c.createBooking);
router.get("/my", c.myBookings);
router.patch("/:id/cancel", c.cancelBooking);

export default router;
