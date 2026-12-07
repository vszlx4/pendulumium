/**
 * inspection/pretty.ts - human-readable UUID v7 breakdown for terminal output.
 *
 *   pretty(uuid) - print every field of a UUID v7
 */

import { decode } from "./decoder.ts";
import type { DecodedUUID } from "./decoder.ts";

/**
 * Print a human-readable breakdown of every field in a UUID v7.
 *
 * @param print - true (default) logs to the console, false only returns the fields.
 * @returns The same object as decode().
 * @throws InvalidUUIDError - if the string is not a valid UUID v7.
 * @example
 *   pretty("019e2c01-6909-7583-800a-8afe60572a94");
 *   //   019e2c01-6909-7583-800a-8afe60572a94
 *   //
 *   //   timestamp    2026-05-15 14:19:10.473 UTC  (1778854750473 ms)
 *   //   sub-ms       ~342 µs into that millisecond
 *   //   ...
 */
export function pretty(uuid: string, { print = true }: { print?: boolean } = {}): DecodedUUID {
  const info  = decode(uuid);
  const stamp = info.date.toISOString().replace("T", " ").replace("Z", "");
  const subUs = Math.floor(info.subMsNs / 1_000);

  if (print) {
    const row = (label: string, value: string): string => `  ${label.padEnd(12)} ${value}`;
    console.log(
      [
        "",
        `  ${info.uuid}`,
        "",
        row("timestamp", `${stamp} UTC  (${String(info.timestampMs)} ms)`),
        row("sub-ms", `~${String(subUs)} µs into that millisecond`),
        row("version", String(info.version)),
        row("variant", info.variant),
        row("sequence", String(info.sequence)),
        row("node ID", `0x${info.nodeId.toString(16)}`),
        row("entropy", `0x${info.entropy.toString(16)}`),
        "",
      ].join("\n"),
    );
  }

  return info;
}
