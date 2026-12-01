import * as service from "../services/movie.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError } from "../utils/httpError.js";

export const getMovies = asyncHandler(async (req, res) => res.json(await service.getAllMovies()));
export const getMovieById = asyncHandler(async (req, res) => {
  const movie = await service.getMovieById(req.params.id);
  if (!movie) throw new HttpError(404, "Фильм не найден");
  res.json(movie);
});
export const createMovie = asyncHandler(async (req, res) => res.status(201).json(await service.createMovie(req.validated.body)));
export const updateMovie = asyncHandler(async (req, res) => {
  const movie = await service.getMovieById(req.params.id);
  if (!movie) throw new HttpError(404, "Фильм не найден");
  res.json(await service.updateMovie(req.params.id, req.body));
});
export const deleteMovie = asyncHandler(async (req, res) => {
  const movie = await service.getMovieById(req.params.id);

  if (!movie) {
    throw new HttpError(404, "Фильм не найден");
  }

  if (movie.sessions.length > 0) {
    throw new HttpError(
      409,
      "Нельзя удалить фильм: сначала удалите связанные сеансы"
    );
  }

  await service.deleteMovie(req.params.id);

  res.json({ message: "Фильм успешно удалён" });
});