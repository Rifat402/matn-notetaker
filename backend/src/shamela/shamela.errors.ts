export class ShamelaNotFoundError extends Error {
  constructor(readonly shamelaBookId: number, readonly pageIndex: number) {
    super(`Shamela has no page ${pageIndex} in book ${shamelaBookId}`);
    this.name = 'ShamelaNotFoundError';
  }
}

/**
 * Shamela refused, timed out or answered with something we cannot read. The
 * message is shown to the student, so it says what happened in plain words.
 */
export class ShamelaUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ShamelaUnavailableError';
  }
}
