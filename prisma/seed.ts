import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const connectionString = process.env.DATABASE_URL;
const schema = process.env.DATABASE_SCHEMA ?? 'kindermotion';

if (!connectionString) {
  throw new Error('DATABASE_URL is not set.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }, { schema }),
});

const DEFAULT_ADMIN = {
  email: 'admin@kindermotion.com',
  password: 'admin123',
  fullName: 'System Admin',
} as const;

async function main() {
  const adminPasswordHash = await bcrypt.hash(DEFAULT_ADMIN.password, 10);

  const admin = await prisma.admins.upsert({
    where: { email: DEFAULT_ADMIN.email },
    update: {
      full_name: DEFAULT_ADMIN.fullName,
      password_hash: adminPasswordHash,
      updated_at: new Date(),
    },
    create: {
      email: DEFAULT_ADMIN.email,
      full_name: DEFAULT_ADMIN.fullName,
      password_hash: adminPasswordHash,
    },
  });

  console.log(`[Seed] Admin ready: ${admin.email} / ${DEFAULT_ADMIN.password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
