import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') return;

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string | string[] = 'Internal server error';

    if (exception instanceof HttpException && status < 500) {
      const errorResponse = exception.getResponse();
      if (typeof errorResponse === 'string') {
        message = errorResponse;
      } else {
        const error = errorResponse as { message?: string | string[] };
        message = error.message || exception.message;
      }
    }

    const path = (request.originalUrl ?? request.url).split('?')[0];
    if (status >= 500) {
      this.logger.error(`${request.method} ${path} - ${status}`);
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      path,
      timestamp: new Date().toISOString(),
    });
  }
}
