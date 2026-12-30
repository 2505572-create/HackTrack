/**
 * HackTrack Database Seed
 * - NO fake hackathons are ever inserted into the database.
 * - Seeds Categories, EventSource registry, an optional Admin bootstrap account (from env),
 *   and runs the LIVE ingestion pipeline against Devpost, Unstop, and Devfolio public APIs.
 */
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth";
import { ensureDefaultSourcesAndCategories, runAllEnabledSources } from "../src/lib/ingestion";

async function main() {
  console.log("1. Seeding categories and event sources...");
  await ensureDefaultSourcesAndCategories();

  const adminEmail = process.env.ADMIN_EMAIL || "admin@hacktrack.local";
  const adminPassword = process.env.ADMIN_PASSWORD || "HackTrackAdmin#2026";
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        email: adminEmail,
        name: "HackTrack Admin",
        role: "ADMIN",
        passwordHash: hashPassword(adminPassword),
        emailVerified: true,
        timezone: "Asia/Kolkata",
        profile: {
          create: {
            city: "Bengaluru",
            state: "Karnataka",
            country: "India",
            interests: JSON.stringify(["AI/ML", "Web Development", "Open Innovation"]),
            preferredMode: "BOTH",
            onboardingDone: true,
          },
        },
      },
    });
    console.log(`2. Created bootstrap admin account: ${adminEmail}`);
  } else {
    console.log(`2. Admin account already exists: ${adminEmail}`);
  }

  console.log("3. Running LIVE ingestion from Devpost, Unstop, and Devfolio public APIs...");
  const result = await runAllEnabledSources();
  console.log("Ingestion results:", JSON.stringify(result, null, 2));
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
