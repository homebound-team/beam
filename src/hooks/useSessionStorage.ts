import { useCallback, useState } from "react";

type UseSessionStorage<T> = [T, (value: T) => void];

/** Keeps state in session storage under `key`. An `undefined` key keeps the state in memory only. */
export function useSessionStorage<T>(key: string | undefined, defaultValue: T): UseSessionStorage<T> {
  let hasSessionStorage = false;
  try {
    hasSessionStorage = !!window.sessionStorage;
  } catch {
    // Catch errors if browser storage access is denied
  }
  const persist = hasSessionStorage && key !== undefined;

  const [state, setState] = useState(() => {
    if (!persist) {
      return defaultValue;
    }
    const parsed = getParsedStorage(key);
    if (parsed) {
      return parsed;
    }
    sessionStorage.setItem(key, JSON.stringify(defaultValue));
    return defaultValue;
  });

  const setAndSave = useCallback(
    (value: T) => {
      if (persist && value) {
        sessionStorage.setItem(key, JSON.stringify(value));
      }
      setState(value);
    },
    [persist, key],
  );

  return [state, setAndSave];
}

function getParsedStorage(key: string) {
  try {
    const storedString = sessionStorage.getItem(key);
    return storedString && JSON.parse(storedString);
  } catch {
    sessionStorage.removeItem(key);
  }
}
