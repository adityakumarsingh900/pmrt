import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { withTimeout } from "./with-timeout";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test("resolves with the value when it arrives in time, and clears its timer", async () => {
  const { promise, resolve } = Promise.withResolvers<string>();
  const result = withTimeout(promise, 100);
  await vi.advanceTimersByTimeAsync(99);
  resolve("done");
  expect(await result).toBe("done");
  expect(vi.getTimerCount()).toBe(0);
});

test("resolves with undefined when time runs out, and ignores a later failure", async () => {
  const { promise, reject } = Promise.withResolvers<string>();
  const onSettled = vi.fn();
  void withTimeout(promise, 100).then(onSettled);
  await vi.advanceTimersByTimeAsync(99);
  expect(onSettled).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(1);
  expect(onSettled).toHaveBeenCalledExactlyOnceWith(undefined);
  expect(vi.getTimerCount()).toBe(0);

  reject(new Error("Too late")); // an unhandled rejection would fail the test run
  await vi.advanceTimersByTimeAsync(0);
});

test("passes a rejection through, and clears its timer", async () => {
  await expect(withTimeout(Promise.reject(new Error("Lookup failed")), 100)).rejects.toThrow("Lookup failed");
  expect(vi.getTimerCount()).toBe(0);
});
