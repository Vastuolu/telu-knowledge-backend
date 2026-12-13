import { InternalServerErrorException, Logger } from '@nestjs/common';

/**
 * Catat error Supabase/PostgREST di log server, lalu lempar 500 dengan pesan
 * generik agar detail query/skema tidak bocor ke client.
 */
export function throwDbError(
  logger: Logger,
  action: string,
  error: unknown,
): never {
  const detail =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);
  logger.error(`Gagal ${action}: ${detail}`);
  throw new InternalServerErrorException(`Gagal ${action}`);
}
