import { ZodError } from "zod";

export function notFoundHandler(req, res, next) {
  res.status(404).json({ error: "Маршрут не найден" });
}

export function errorHandler(error, req, res, next) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: "Ошибка валидации",
      details: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    });
  }

  if (error.code === "P2002") {
    return res.status(409).json({ error: "Такая запись уже существует" });
  }
  if (error.code === "P2025") {
    return res.status(404).json({ error: "Запись не найдена" });
  }

  const status = error.status || 500;
  if (status >= 500) console.error(error);

  return res.status(status).json({
    error: status === 500 ? "Внутренняя ошибка сервера" : error.message
  });
}
