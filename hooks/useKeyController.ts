'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SECRET_CODE } from '@/lib/config';
import { getCandidates, otherLang, type Lang } from '@/lib/t9';

export type Mode = 'type' | 'select';

export interface KeyField {
  key: string;
  ref: React.RefObject<HTMLInputElement | null>;
  value: string;
  setValue: (value: string) => void;
}

interface Options {
  fields: KeyField[];
  onShortcut: (digit: number) => void;
  onCode: () => void;
  onLock: () => void;
  isSecret: boolean;
  onModeChange: (mode: Mode, activeKey: string) => void;
  /** While true (the game is open) every key is left to the game's own handler. */
  suspended?: boolean;
}

/**
 * Single dispatcher for every key. Replaces the old scattered branches.
 *
 * type mode: 2-9 = predictive T9, 0 = space, 1 = backspace, # = language.
 *            No real input is focused in this mode, so the phone cannot open
 *            its own native text dialog over the app's T9 handling.
 * select mode: 1-5 = shortcuts, 9 = start secret code, 0 = lock secret area.
 *            Real inputs are mounted here for plain keyboard/touch typing.
 * * always toggles between the two modes.
 */
export function useKeyController(options: Options) {
  const { fields, onShortcut, onCode, onLock, isSecret, onModeChange, suspended = false } = options;

  const [mode, setModeState] = useState<Mode>('type');
  const [lang, setLangState] = useState<Lang>('en');
  const [activeKey, setActiveKeyState] = useState('search');
  const [digits, setDigitsState] = useState('');
  const [candidates, setCandidatesState] = useState<string[]>([]);
  const [candidateIndex, setCandidateIndexState] = useState(0);

  const modeRef = useRef<Mode>('type');
  const langRef = useRef<Lang>('en');
  const activeKeyRef = useRef('search');
  const digitsRef = useRef('');
  const candidatesRef = useRef<string[]>([]);
  const candidateIndexRef = useRef(0);
  const baseRef = useRef('');
  const codeRef = useRef('');

  const setMode = (value: Mode) => {
    modeRef.current = value;
    setModeState(value);
  };
  const setLang = (value: Lang) => {
    langRef.current = value;
    setLangState(value);
  };
  const setActiveKey = useCallback((key: string) => {
    activeKeyRef.current = key;
    setActiveKeyState(key);
    const field = fields.find((item) => item.key === key);
    baseRef.current = field?.value ?? '';
    setDigits('');
    setCandidates([]);
    setCandidateIndex(0);
  }, [fields]);
  const setDigits = (value: string) => {
    digitsRef.current = value;
    setDigitsState(value);
  };
  const setCandidates = (value: string[]) => {
    candidatesRef.current = value;
    setCandidatesState(value);
  };
  const setCandidateIndex = (value: number) => {
    candidateIndexRef.current = value;
    setCandidateIndexState(value);
  };

  const ensureField = useCallback((): KeyField | null => {
    return fields.find((field) => field.key === activeKeyRef.current) ?? null;
  }, [fields]);

  const activeWord = () => candidatesRef.current[candidateIndexRef.current] ?? digitsRef.current;

  const pressDigit = useCallback(
    (digit: string) => {
      const field = ensureField();
      if (!field) return;
      if (!digitsRef.current) baseRef.current = field.value;
      const next = digitsRef.current + digit;
      setDigits(next);
      const found = getCandidates(next, langRef.current);
      setCandidates(found);
      setCandidateIndex(0);
      field.setValue(baseRef.current + (found[0] ?? next));
    },
    [ensureField],
  );

  const commit = useCallback(
    (space: boolean) => {
      if (!digitsRef.current) return;
      const suffix = space ? ' ' : '';
      const text = baseRef.current + activeWord() + suffix;
      ensureField()?.setValue(text);
      baseRef.current = text;
      setDigits('');
      setCandidates([]);
      setCandidateIndex(0);
    },
    [ensureField],
  );

  const backspace = useCallback(() => {
    const field = ensureField();
    if (!field) return;
    if (digitsRef.current) {
      const next = digitsRef.current.slice(0, -1);
      setDigits(next);
      if (!next) {
        setCandidates([]);
        setCandidateIndex(0);
        field.setValue(baseRef.current);
      } else {
        const found = getCandidates(next, langRef.current);
        setCandidates(found);
        setCandidateIndex(0);
        field.setValue(baseRef.current + (found[0] ?? next));
      }
      return;
    }
    const next = field.value.slice(0, -1);
    baseRef.current = next;
    field.setValue(next);
  }, [ensureField]);

  const pickCandidate = useCallback(
    (index: number) => {
      const field = ensureField();
      const word = candidatesRef.current[index];
      if (!field || !word) return;
      setCandidateIndex(index);
      field.setValue(baseRef.current + word);
    },
    [ensureField],
  );

  const toggleLang = useCallback(() => {
    const next = otherLang(langRef.current);
    setLang(next);
    if (!digitsRef.current) return;
    const found = getCandidates(digitsRef.current, next);
    setCandidates(found);
    setCandidateIndex(0);
    ensureField()?.setValue(baseRef.current + (found[0] ?? digitsRef.current));
  }, [ensureField]);

  const toggleMode = useCallback(() => {
    commit(false);
    const next = modeRef.current === 'type' ? 'select' : 'type';
    setMode(next);
    onModeChange(next, activeKeyRef.current);
  }, [commit, onModeChange]);

  /** Plain typing happened in a real input; keep the T9 base in sync. */
  const onPlainChange = useCallback((key: string, value: string) => {
    activeKeyRef.current = key;
    setActiveKeyState(key);
    baseRef.current = value;
    setDigits('');
    setCandidates([]);
    setCandidateIndex(0);
  }, []);

  /** A real input gained focus. */
  const onFocusField = useCallback((key: string, value: string) => {
    activeKeyRef.current = key;
    setActiveKeyState(key);
    baseRef.current = value;
    setDigits('');
    setCandidates([]);
    setCandidateIndex(0);
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (suspended) return;
      const key = event.key;

      if (codeRef.current) {
        if (/^\d$/.test(key)) {
          event.preventDefault();
          const next = codeRef.current + key;
          codeRef.current = next;
          if (next.length === SECRET_CODE.length) {
            codeRef.current = '';
            if (next === SECRET_CODE) onCode();
          }
          return;
        }
        codeRef.current = '';
        if (key === 'Escape') return;
      }

      if (key === '*') {
        event.preventDefault();
        toggleMode();
        return;
      }

      if (modeRef.current === 'select') {
        if (key === '9') {
          event.preventDefault();
          codeRef.current = '9';
          return;
        }
        if (/^[1-6]$/.test(key)) {
          event.preventDefault();
          onShortcut(Number(key));
          return;
        }
        if (key === '0' && isSecret) {
          event.preventDefault();
          onLock();
          return;
        }
      } else {
        if (/^[2-9]$/.test(key)) {
          event.preventDefault();
          pressDigit(key);
          return;
        }
        if (key === '0') {
          event.preventDefault();
          commit(true);
          return;
        }
        if (key === '1') {
          event.preventDefault();
          backspace();
          return;
        }
        if (key === '#') {
          event.preventDefault();
          toggleLang();
          return;
        }
      }

      if (key === 'Escape') {
        (document.activeElement as HTMLElement | null)?.blur();
        if (digitsRef.current) {
          setDigits('');
          setCandidates([]);
          setCandidateIndex(0);
        }
      }
    },
    [backspace, commit, isSecret, onCode, onLock, onShortcut, pressDigit, suspended, toggleLang, toggleMode],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return {
    mode,
    lang,
    activeKey,
    digits,
    candidates,
    candidateIndex,
    setActiveKey,
    pressDigit,
    commit,
    backspace,
    pickCandidate,
    toggleMode,
    toggleLang,
    onPlainChange,
    onFocusField,
  };
}
