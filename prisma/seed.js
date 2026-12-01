import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import argon2 from "argon2";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

try {
  const passwordHash = await argon2.hash("Admin12345!", { type: argon2.argon2id });
  await prisma.user.upsert({
    where: { email: "admin@cinemap.local" },
    update: {},
    create: {
      name: "CINEMAP Admin",
      email: "admin@cinemap.local",
      passwordHash,
      role: "ADMIN"
    }
  });

  const movie = await prisma.movie.upsert({
    where: { id: 1 },
    update: {},
    create: {
      title: "Интерстеллар",
      description: "Научно-фантастический фильм о путешествии через пространство и время",
      duration: 169,
      ageRating: "12+",
      posterUrl: "https://example.com/interstellar.jpg"
    }
  });

  const hall = await prisma.hall.upsert({
    where: { id: 1 },
    update: {},
    create: { name: "Зал 1", capacity: 100 }
  });

  const existingSession = await prisma.session.findFirst({
    where: { movieId: movie.id, hallId: hall.id }
  });
  if (!existingSession) {
    await prisma.session.create({
      data: {
        movieId: movie.id,
        hallId: hall.id,
        startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        price: 2500
      }
    });
  }
  console.log("Seed завершён. Администратор: admin@cinemap.local / Admin12345!");
} finally {
  await prisma.$disconnect();
}
