'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';
import { SECRET_CODE } from '@/lib/config';
import type { View } from '@/lib/types';

type Options = {
  view: View;
  passwordBufferRef: MutableRefObject<string>;
  commandArmedRef: MutableRefObject<boolean>;
  setCommandArmedState: (armed: boolean) => void;
  onShortcut: (digit: number) => void;
  onGoToHistoryRow: (index: number) => void;
  onFocusSearch: () => void;
  onUnlock: () => void;
  onLock: () => void;
  onMessage: (message: string) => void;
};

/**
 * Global keyboard state machine. Options are read from a ref so the listener
 * is attached once instead of being recreated on every state change.
 */
export function useShortcuts(options: Options): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const {
        view,
        passwordBufferRef,
        commandArmedRef,
        setCommandArmedState,
        onShortcut,
        onGoToHistoryRow,
        onFocusSearch,
        onUnlock,
        onLock,
        onMessage,
      } = optionsRef.current;

      const target = event.target as HTMLElement | null;
      const editing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable === true;
      const key = event.key;

      // Once a code is being typed, every digit is captured silently. In
      // particular the second digit must never run a normal 1-5 shortcut.
      if (passwordBufferRef.current.length > 0) {
        if (/^\d$/.test(key)) {
          event.preventDefault();
          const next = passwordBufferRef.current + key;
          passwordBufferRef.current = next;
          if (next.length === SECRET_CODE.length) {
            passwordBufferRef.current = '';
            if (next === SECRET_CODE) onUnlock();
          }
          return;
        }
        passwordBufferRef.current = '';
        if (key === 'Escape') return;
      }

      // 9 is unbound on purpose; it only starts the hidden code sequence.
      if (key === '9' && (!editing || commandArmedRef.current)) {
        event.preventDefault();
        setCommandArmedState(false);
        passwordBufferRef.current = '9';
        return;
      }

      // Arm a one-shot command prefix. Needed while typing so digits stay usable
      // as normal characters in a search query.
      if (key === '*' || key === '#') {
        event.preventDefault();
        setCommandArmedState(true);
        onMessage('Command: press 1-5');
        return;
      }

      if (commandArmedRef.current) {
        if (/^[1-5]$/.test(key)) {
          event.preventDefault();
          onShortcut(Number(key));
        }
        setCommandArmedState(false);
        return;
      }

      // Feature phones cannot always focus the buttons, so digits also work
      // directly whenever a text field is not being edited.
      if (/^[1-5]$/.test(key) && !editing) {
        event.preventDefault();
        onShortcut(Number(key));
        return;
      }

      // Undocumented: 0 silently leaves the hidden area and forgets its data.
      if (key === '0' && view === 'secret') {
        event.preventDefault();
        onLock();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'k') {
        event.preventDefault();
        if (view !== 'secret') onGoToHistoryRow(-1);
        onFocusSearch();
        return;
      }

      if (key === '/' && !editing) {
        event.preventDefault();
        if (view !== 'secret') onGoToHistoryRow(-1);
        onFocusSearch();
        return;
      }

      if (key === 'Escape') {
        if (editing) (target as HTMLInputElement).blur();
        setCommandArmedState(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
