import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

let dbUrl: string | undefined = undefined;

if (process.env.VERCEL) {
  const tmpDbPath = path.join('/tmp', 'dev.db');
  
  if (!fs.existsSync(tmpDbPath)) {
    try {
      const sourceDbPath = path.join(process.cwd(), 'prisma', 'dev.db');
      if (fs.existsSync(sourceDbPath)) {
        fs.copyFileSync(sourceDbPath, tmpDbPath);
      }
    } catch (e) {
      console.error('Failed to copy sqlite db', e);
    }
  }
  dbUrl = `file:${tmpDbPath}`;
}

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    datasourceUrl: dbUrl,
    log: ['query'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
