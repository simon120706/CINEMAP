import { prisma } from "../config/prisma.js";

export const getAllMovies = () => prisma.movie.findMany({ orderBy: { createdAt: "desc" } });
export const getMovieById = (id) => prisma.movie.findUnique({
  where: { id: Number(id) },
  include: { sessions: { include: { hall: true }, orderBy: { startsAt: "asc" } } }
});
export const createMovie = (data) => prisma.movie.create({ data });
export const updateMovie = (id, data) => prisma.movie.update({ where: { id: Number(id) }, data });
export const deleteMovie = (id) => prisma.movie.delete({ where: { id: Number(id) } });
