"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * State mirrored to sessionStorage. It starts from the fallback on the first render so server and
 * client markup match, then restores a validated stored value after mount.
 */
export function useSessionState<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
): readonly [T, (next: T) => void, () => void] {
  const [value, setValue] = useState<T>(fallback);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw === null) return;
      const parsed: unknown = JSON.parse(raw);
      if (isValid(parsed)) setValue(parsed);
    } catch {
      return;
    }
  }, [key, isValid]);

  const update = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        return;
      }
    },
    [key],
  );

  const clear = useCallback(() => {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      return;
    }
  }, [key]);

  return [value, update, clear] as const;
}
