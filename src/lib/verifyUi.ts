import { useSyncExternalStore } from 'react';

/** Which quest's proof sheet is open (one at a time, opened from any quest list). */
let openId: string | null = null;
const listeners = new Set<() => void>();

export const verifyUi = {
  open(questId: string) {
    openId = questId;
    listeners.forEach((l) => l());
  },
  close() {
    openId = null;
    listeners.forEach((l) => l());
  },
};

export function useVerifyOpen(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => openId,
    () => null,
  );
}
