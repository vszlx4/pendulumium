"""
core/batch.py - efficient bulk UUID v7 generation.

  batch(n) - generate n guaranteed-monotonic UUID v7 values in one call

Acquires the generator lock once for the entire batch rather than once
per ID, making bulk generation faster than calling uuid7() in a loop
and guaranteeing monotonic ordering across the whole batch.
"""

from __future__ import annotations

import secrets

from .generator import Pendulumium


def batch(n: int, *, as_string: bool = True, formatted: bool = True) -> list[int | str]:
  """
  Generate *n* guaranteed-monotonic UUID v7 values in one call.

  Args:
    n:         number of UUIDs to generate. Must be >= 1.
    as_string: if True (default), returns hex strings.
               if False, returns 128-bit integers.
    formatted: if True (default), inserts RFC hyphens (8-4-4-4-12).
               ignored when as_string is False.

  Returns:
    List of UUIDs in chronological order.

  Raises:
    ValueError         - if n < 1.
    ClockRollbackError - on clock rollback (unless on_clock_rollback() is set).

  Example:
    >>> ids = batch(1000)
    >>> ids == sort(ids)
    True
  """
  if n < 1:
    raise ValueError(f"n must be >= 1, got {n}.")

  results: list[int | str] = []
  gen = Pendulumium

  with gen._lock:
    for _ in range(n):
      ms, ns_rem, gen._counter = gen._next_slot(
        gen._last_ms, gen._last_ns, gen._counter
      )

      gen._last_ms          = ms
      gen._last_ns          = ns_rem
      gen._total_generated += 1
      gen._peak_per_ms      = max(gen._peak_per_ms, gen._counter)

      # assembly inlined, a _build() + _format() call per ID costs ~15% here
      uuid_int = (
          ((ms & 0xFFFF_FFFF_FFFF)            << 80)
        | (0x7                                << 76)
        | (((ns_rem * 0xFFF) // 999_999)      << 64)
        | (0b10                               << 62)
        | (gen._counter                       << 48)
        | (gen._node_id                       << 32)
        | secrets.randbits(32)
      )

      if not as_string:
        results.append(uuid_int)
      else:
        h = f"{uuid_int:032x}"
        results.append(
          f"{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:]}" if formatted else h
        )

  return results
