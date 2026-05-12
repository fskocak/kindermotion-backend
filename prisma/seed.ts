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

const DEFAULT_TEACHER = {
  email: 'teacher@kindermotion.com',
  password: 'teacher123',
  fullName: 'Demo Teacher',
} as const;

async function main() {
  const adminPasswordHash = await bcrypt.hash(DEFAULT_ADMIN.password, 10);
  const teacherPasswordHash = await bcrypt.hash(DEFAULT_TEACHER.password, 10);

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

  const teacher = await prisma.teachers.upsert({
    where: { email: DEFAULT_TEACHER.email },
    update: {
      full_name: DEFAULT_TEACHER.fullName,
      password_hash: teacherPasswordHash,
      updated_at: new Date(),
    },
    create: {
      email: DEFAULT_TEACHER.email,
      full_name: DEFAULT_TEACHER.fullName,
      password_hash: teacherPasswordHash,
    },
  });

  const classItem = await prisma.classes.upsert({
    where: {
      id: '7a4d4eb4-0000-4000-8000-000000000001',
    },
    update: {
      name: 'Demo Classroom',
      teacher_id: teacher.id,
    },
    create: {
      id: '7a4d4eb4-0000-4000-8000-000000000001',
      name: 'Demo Classroom',
      teacher_id: teacher.id,
    },
  });

  await prisma.monitoring_configs.upsert({
    where: {
      classroom_id: classItem.id,
    },
    update: {
      is_enabled: true,
      distance_alerts_enabled: true,
      motion_summary_enabled: true,
      recording_enabled: true,
      snapshot_enabled: true,
      proximity_threshold_cm: 100,
      updated_by_user_id: admin.id,
    },
    create: {
      classroom_id: classItem.id,
      is_enabled: true,
      distance_alerts_enabled: true,
      motion_summary_enabled: true,
      recording_enabled: true,
      snapshot_enabled: true,
      proximity_threshold_cm: 100,
      updated_by_user_id: admin.id,
    },
  });

  await prisma.inference_sources.upsert({
    where: {
      source_key: 'training-service.inference',
    },
    update: {
      classroom_id: classItem.id,
      camera_id: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      is_active: true,
    },
    create: {
      source_key: 'training-service.inference',
      classroom_id: classItem.id,
      camera_id: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      is_active: true,
    },
  });

  console.log(`Admin ready: ${admin.email} / ${DEFAULT_ADMIN.password}`);
  console.log(`Teacher ready: ${teacher.email} / ${DEFAULT_TEACHER.password}`);
  console.log('Inference source ready: training-service.inference');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
