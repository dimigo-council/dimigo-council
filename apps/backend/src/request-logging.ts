import { Logger, type INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import type { ProbablyAuthenticatedRequest } from './auth/session.guard.ts';
import { DatabaseService } from './db/database.service.ts';
import { requests } from './db/schema/index.ts';

function noNewLine(value: string): string {
  return value.replace(/[\r\n]/g, ' ');
}

export function configureRequestLogging(app: INestApplication): void {
  const logger = new Logger('CustomLoggerMiddleware');
  const database = app.get(DatabaseService);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const startedAt = Date.now();
    const ip = noNewLine(
      String(
        req.headers['cf-connecting-ip'] ??
          req.socket.remoteAddress ??
          'unknown',
      ),
    );
    const forwardedForHeader = req.headers['x-forwarded-for'];
    const forwardedFor = forwardedForHeader
      ? noNewLine(
          Array.isArray(forwardedForHeader)
            ? forwardedForHeader.join(' > ')
            : forwardedForHeader.replace(/,/g, ' > '),
        )
      : undefined;
    const userAgent = req.headers['user-agent']
      ? noNewLine(req.headers['user-agent'])
      : null;
    const originURL = req.path;
    const httpVersion = `HTTP/${req.httpVersion}`;

    res.once('finish', () => {
      const durationMs = Date.now() - startedAt;
      const session = (req as ProbablyAuthenticatedRequest).authSession;
      const authorization = session
        ? `${session.user.id}(${noNewLine(session.user.name ?? 'unknown')})`
        : req.headers.authorization
          ? 'failed'
          : 'unknown';

      logger.log(
        `From ${forwardedFor ? `${forwardedFor} through ${ip}` : ip} (${userAgent ?? 'undefined'}) - Requested "${req.method} ${originURL} ${httpVersion}" | Responded with HTTP ${res.statusCode} by uid{${authorization}} +${durationMs}ms`,
      );

      void database.db
        .insert(requests)
        .values({
          ip,
          userAgent,
          reqMethod: req.method,
          originURL,
          httpVersion,
          statusCode: res.statusCode,
          authorization,
          durationMs,
        })
        .catch((error: unknown) =>
          logger.error('Failed to log request to DB', error),
        );
    });

    next();
  });
}
