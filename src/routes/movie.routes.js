import { Router } from "express";
import * as controller from "../controllers/movie.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { movieSchema } from "../schemas/index.js";

const router = Router();
router.get("/", controller.getMovies);
router.get("/:id", controller.getMovieById);
router.post("/", requireAuth, requireRole("ADMIN"), validate(movieSchema), controller.createMovie);
router.patch("/:id", requireAuth, requireRole("ADMIN"), controller.updateMovie);
router.delete("/:id", requireAuth, requireRole("ADMIN"), controller.deleteMovie);
export default router;
