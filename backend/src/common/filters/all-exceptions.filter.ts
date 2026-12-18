import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'An unexpected server error occurred.';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object' && 'message' in body) {
        message = (body as { message: string | string[] }).message;
      }
    } else if (exception && typeof exception === 'object') {
      const errObj = exception as { code?: number; name?: string; message?: string };
      if (errObj.code === 11000) {
        status = HttpStatus.CONFLICT;
        message = 'A record with this unique value already exists.';
      } else if (errObj.name === 'CastError') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Invalid resource identifier format.';
      } else if (errObj.name === 'ValidationError') {
        status = HttpStatus.BAD_REQUEST;
        message = errObj.message || 'Database validation failed.';
      }
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
