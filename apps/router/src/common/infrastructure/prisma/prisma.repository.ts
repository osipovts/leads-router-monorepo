import { causeChain } from '../cause-chain';
import type { PrismaClient } from './generated/client';
import { Prisma } from './generated/client';
import { DATABASE_UNAVAILABLE_ERROR_CODES, DatabaseUnavailableException } from './prisma.exceptions';

export abstract class PrismaRepository {
  protected constructor(protected readonly prisma: PrismaClient) {}

  protected async execute<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error: unknown) {
      if (this.isDatabaseUnavailableError(error)) {
        throw new DatabaseUnavailableException(error);
      }

      throw error;
    }
  }

  private isDatabaseUnavailableError(error: unknown): boolean {
    if (error instanceof Prisma.PrismaClientInitializationError) {
      return true;
    }

    for (const cause of causeChain(error)) {
      if ('code' in cause && DATABASE_UNAVAILABLE_ERROR_CODES.has(String(cause.code))) {
        return true;
      }
    }

    return false;
  }
}
