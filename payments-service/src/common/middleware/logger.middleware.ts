import {
  Injectable,
  NestMiddleware,
  Logger,
} from '@nestjs/common';

import {
  Request,
  Response,
  NextFunction,
} from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const method = req.method;
    const path = req.originalUrl.split('?')[0];
    const startTime = Date.now();

    res.on('finish', () => {
      const statusCode = res.statusCode;
      const duration = Date.now() - startTime;

      this.logger.log(
        `${method} ${path} ${statusCode} - ${duration}ms`,
      );
    });

    next();
  }
}