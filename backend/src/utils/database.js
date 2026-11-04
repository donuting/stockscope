/** The one Prisma client. It pools connections itself, so never construct another per request. */
import { PrismaClient } from '@prisma/client';
import { PrismaMssql } from '@prisma/adapter-mssql';
import { config } from '../config/env.js';

export const prisma = new PrismaClient({ adapter: new PrismaMssql(config.databaseUrl) });
