/**
 * Typed Codeforces errors (CODEFORCES_API_GUIDE.md section 9).
 * Messages are for internal logs only; the API layer must never forward the
 * upstream comment verbatim to clients (SECURITY.md SEC-5.6).
 */
export class CodeforcesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class CFRateLimited extends CodeforcesError {
  readonly comment: string | undefined;

  constructor(comment?: string) {
    super("Codeforces rate limit exceeded");
    this.comment = comment;
  }
}

export class CFUnavailable extends CodeforcesError {}

export class CFBadResponse extends CodeforcesError {
  readonly comment: string | undefined;

  constructor(comment?: string) {
    super("Codeforces returned an unexpected response");
    this.comment = comment;
  }
}
