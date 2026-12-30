/**
 * Exponential Backoff + Jitter & Circuit Breaker
 * Protects Supabase & Free Public APIs from retry storms on flaky cellular connections.
 */

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

export async function withExponentialBackoff<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 4;
  const baseDelayMs = options.baseDelayMs ?? 800;
  const maxDelayMs = options.maxDelayMs ?? 20000;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts) break;

      const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
      const jitter = Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, exp + jitter));
    }
  }

  throw lastError;
}

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  private failureCount = 0;
  private state: CircuitState = 'CLOSED';
  private openedAtMs = 0;

  constructor(
    private readonly failureThreshold = 5,
    private readonly cooldownMs = 30000
  ) {}

  public getState(nowMs: number = Date.now()): CircuitState {
    if (this.state === 'OPEN' && nowMs - this.openedAtMs >= this.cooldownMs) {
      this.state = 'HALF_OPEN';
    }
    return this.state;
  }

  public canExecute(nowMs: number = Date.now()): boolean {
    const current = this.getState(nowMs);
    return current === 'CLOSED' || current === 'HALF_OPEN';
  }

  public recordSuccess(): void {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  public recordFailure(nowMs: number = Date.now()): void {
    this.failureCount += 1;
    if (this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAtMs = nowMs;
    }
  }
}
