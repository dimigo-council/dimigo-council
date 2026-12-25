import type { ConfigService } from '@nestjs/config';

/** Both the issuer and the audience of access tokens. */
export const TOKEN_ISSUER = 'dimigo-council';

/** The HS256 key access tokens are signed and verified with. */
export function accessTokenKey(config: ConfigService): Uint8Array {
  const secret = config.getOrThrow<string>('ACCESS_TOKEN_SECRET');
  if (Buffer.byteLength(secret) < 32)
    throw new Error('ACCESS_TOKEN_SECRET must contain at least 32 bytes');
  return new TextEncoder().encode(secret);
}
