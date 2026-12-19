import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import type { Request, Response } from 'express';
import type { Socket } from 'socket.io';

@Catch()
export class ChatExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ChatExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const contextType = host.getType();

    if (contextType === 'ws') {
      const client = host.switchToWs().getClient<Socket>();
      const payload = this.toWsPayload(exception);

      this.logger.warn(
        `WS error on socket ${client.id}: ${payload.message}`,
      );
      client.emit('chat:error', payload);
      return;
    }

    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const { status, message } = this.toHttpPayload(exception);

    if (status >= 500) {
      this.logger.error(
        `HTTP ${status} on ${req.method} ${req.originalUrl ?? req.url}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    res.status(status).json({
      statusCode: status,
      message,
      path: req.originalUrl ?? req.url,
      timestamp: new Date().toISOString(),
    });
  }

  private toHttpPayload(exception: unknown): {
    status: number;
    message: string | string[];
  } {
    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      if (typeof response === 'string') {
        return { status: exception.getStatus(), message: response };
      }
      if (typeof response === 'object' && response !== null && 'message' in response) {
        return {
          status: exception.getStatus(),
          message: (response as { message: string | string[] }).message,
        };
      }
      return { status: exception.getStatus(), message: exception.message };
    }

    if (exception instanceof WsException) {
      const err = exception.getError();
      return {
        status: HttpStatus.BAD_REQUEST,
        message: typeof err === 'string' ? err : 'WebSocket error',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }

  private toWsPayload(exception: unknown): {
    code: string;
    message: string;
  } {
    if (exception instanceof WsException) {
      const err = exception.getError();
      return {
        code: 'WS_ERROR',
        message: typeof err === 'string' ? err : 'WebSocket error',
      };
    }

    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : typeof response === 'object' &&
              response !== null &&
              'message' in response
            ? String((response as { message: string | string[] }).message)
            : exception.message;

      return {
        code: `HTTP_${exception.getStatus()}`,
        message,
      };
    }

    return {
      code: 'INTERNAL_ERROR',
      message: 'Failed to process chat event',
    };
  }
}