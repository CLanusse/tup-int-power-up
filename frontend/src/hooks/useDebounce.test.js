import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebounce } from "./useDebounce";

afterEach(() => {
  vi.useRealTimers();
});

describe("useDebounce", () => {
  it("devuelve el último valor recién cuando deja de cambiar 300 ms", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebounce(value), {
      initialProps: { value: "" },
    });

    for (const value of ["p", "pr", "pre", "pres", "press"]) {
      rerender({ value });
      act(() => vi.advanceTimersByTime(100));
    }
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe("press");
  });
});
