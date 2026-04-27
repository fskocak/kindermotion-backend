import { HttpException, HttpStatus } from '@nestjs/common';

export interface InferenceIngestErrorDetail {
  path: string;
  message: string;
}

const ERROR_LABELS: Readonly<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Unprocessable Entity',
};

export class InferenceIngestError extends HttpException {
  constructor(
    statusCode: HttpStatus.BAD_REQUEST | HttpStatus.UNPROCESSABLE_ENTITY,
    message: string,
    details?: readonly InferenceIngestErrorDetail[],
  ) {
    super(
      {
        statusCode,
        error: ERROR_LABELS[statusCode],
        message,
        ...(details && details.length > 0 ? { details } : {}),
      },
      statusCode,
    );
  }

  static badRequest(
    message: string,
    details?: readonly InferenceIngestErrorDetail[],
  ) {
    return new InferenceIngestError(HttpStatus.BAD_REQUEST, message, details);
  }

  static unprocessable(
    message: string,
    details?: readonly InferenceIngestErrorDetail[],
  ) {
    return new InferenceIngestError(
      HttpStatus.UNPROCESSABLE_ENTITY,
      message,
      details,
    );
  }
}
