import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { ZodType } from 'zod';

/** Options for `@Body()` and `@Query()` that validate the value with a schema. */
export function validated(schema: ZodType) {
  return { schema, pipes: [StandardSchemaValidationPipe] };
}
