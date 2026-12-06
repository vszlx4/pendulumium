/**
 * core/exceptions.ts - custom errors for pendulumium.
 *
 *   PendulumiumError   - base error for all pendulumium errors
 *   ClockRollbackError - thrown when the system clock moves backwards
 *   InvalidUUIDError   - thrown when a string is not a valid UUID v7
 */

/** Base error for all pendulumium errors. */
export class PendulumiumError extends Error {
  override name = "PendulumiumError";
}

/** Thrown when the system clock moves backwards. */
export class ClockRollbackError extends PendulumiumError {
  override name = "ClockRollbackError";
  readonly lastMs: number;
  readonly currentMs: number;

  constructor(lastMs: number, currentMs: number) {
    super(
      `Clock moved backwards: last=${String(lastMs)}ms, now=${String(currentMs)}ms ` +
        `(delta=${String(lastMs - currentMs)}ms). ` +
        "Check for NTP sync, VM clock drift, or manual clock changes.",
    );
    this.lastMs    = lastMs;
    this.currentMs = currentMs;
  }
}

/** Thrown when a string is not a valid UUID v7. */
export class InvalidUUIDError extends PendulumiumError {
  override name = "InvalidUUIDError";
  readonly value: string;

  constructor(value: string, reason = "") {
    super(`Invalid UUID v7: ${JSON.stringify(value)}${reason ? ` - ${reason}` : ""}`);
    this.value = value;
  }
}
