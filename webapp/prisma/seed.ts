import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_ITEMS } from '../src/lib/core/coding.ts';

const db = new PrismaClient();
const login = process.env.SEED_OWNER_LOGIN, pass = process.env.SEED_OWNER_PASSWORD;
if (!login || !pass || pass.length < 10) throw new Error('Set SEED_OWNER_LOGIN and SEED_OWNER_PASSWORD (min 10 chars) in the environment.');
// Only creates what is missing. Never deletes or resets existing data.
await db.user.upsert({ where: { loginId: login }, update: {}, create: { loginId: login, name: process.env.SEED_OWNER_NAME || 'Owner', role: 'OWNER', passwordHash: await bcrypt.hash(pass, 12) } });
for (const i of DEFAULT_ITEMS) await db.item.upsert({ where: { code: i.code }, update: {}, create: i });
console.log('seed ok');
await db.$disconnect();
