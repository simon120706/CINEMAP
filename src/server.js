import "dotenv/config";
import app from "./app.js";
import { prisma } from "./config/prisma.js";

const PORT = process.env.PORT || 3000;
if (!process.env.DATABASE_URL) throw new Error("Не задан DATABASE_URL в .env");
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET должен содержать не менее 32 символов");
}

const server = app.listen(PORT, () => {
  console.log(`CINEMAP API запущен: http://localhost:${PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
