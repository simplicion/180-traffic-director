import path from 'path';
import dotenv from 'dotenv';
import { AdminAuthService } from '../src/services/admin-auth.service';
import { AdminOpsService } from '../src/services/admin-ops.service';
import { prisma } from '@workspace/db';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

async function main() {
  if (!process.env.ADMIN_SEED_PASSWORD && !process.env.ADMIN_PASSWORD_HASH) {
    console.error('Missing ADMIN_SEED_PASSWORD or ADMIN_PASSWORD_HASH in environment.');
    process.exit(1);
  }
  await AdminOpsService.ensureSchema();
  await AdminAuthService.ensureSeededAdmin();
  console.log('Admin account seed complete.');
}

main()
  .catch((err) => {
    console.error('Failed to seed admin account:', err?.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
