import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { mongo } from 'mongoose';

const { MongoServerError } = mongo;

// Exception filter: MongoDB error 11000 (unique index) means the email is already used.
// Without this filter the client would get a 500.
@Catch(MongoServerError)
export class MongoDuplicateKeyFilter implements ExceptionFilter {
  catch(error: InstanceType<typeof MongoServerError>, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (error.code === 11000) {
      return res.status(HttpStatus.CONFLICT).json({
        statusCode: HttpStatus.CONFLICT,
        message: 'Email is already registered',
        error: 'Conflict',
      });
    }
    return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Database error',
    });
  }
}
