import { Router } from "express";
import * as c from "../controllers/session.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { sessionSchema } from "../schemas/index.js";

const router = Router();

router.get("/", c.listSessions);
router.get("/:id", c.getSession);

router.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  validate(sessionSchema),
  c.createSession
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validate(sessionSchema),
  c.updateSession
);

router.delete("/:id", requireAuth, requireRole("ADMIN"), c.deleteSession);

export default router;