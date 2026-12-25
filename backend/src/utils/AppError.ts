export class AppError extends Error {
  public statusCode: number;
  /** Código estable para que el cliente distinga casos (por ejemplo, EMAIL_NOT_VERIFIED). */
  public code?: string;

  constructor(message: string, statusCode = 400, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}
