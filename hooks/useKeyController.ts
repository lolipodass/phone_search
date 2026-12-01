'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SECRET_CODE } from '@/lib/config';
import { getCandidates, otherLang, type Lang } from '@/lib/t9';

export type Mode = 'type' | 'select';

export interface KeyField {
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
  focusSearch: () => void;
}

/**
 * Single dispatcher for every key. Replaces the old scattered branches.
 * type mode: 2-9 = predictive T9, 0 = space, 1 = backspace, # = language.
 * select mode: 1-5 = shortcuts, 9 = start secret code, 0 = lock secret area.
 * * always toggles between the two modes.
 */
export function useKeyController(options: Options) {
  const { fields, onShortcut, onCode, onLock, isSecret, focusSearch } = options;

  const [mode, setModeState] = useState<Mode>('type');
  const [lang, setLangState] = useState<Lang>('en');
  const [digits, setDigitsState] = useState('');
  const [candidates, setCandidatesState] = useState<string[]>([]);
  const [candidateIndex, setCandidateIndexState] = useState(0);

  const modeRef = useRef<Mode>('type');
  const langRef = useRef<Lang>('en');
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

  const activeField = useCallback((): KeyField | null => {
    const active = document.activeElement;
    for (const field of fields) {
      if (field.ref.current && field.ref.current === active) return field;
    }
    return null;
  }, [fields]);

  const ensureField = useCallback((): KeyField | null => {
    const current = activeField();
    if (current) return current;
    focusSearch();
    for (const field of fields) {
      if (field.ref.current === document.activeElement) return field;
    }
    return null;
  }, [activeField, fields, focusSearch]);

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
      activeField()?.setValue(text);
      baseRef.current = text;
      setDigits('');
      setCandidates([]);
      setCandidateIndex(0);
    },
    [activeField],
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
      const field = activeField();
      const word = candidatesRef.current[index];
      if (!field || !word) return;
      setCandidateIndex(index);
      field.setValue(baseRef.current + word);
    },
    [activeField],
  );

  const toggleLang = useCallback(() => {
    const next = otherLang(langRef.current);
    setLang(next);
    if (!digitsRef.current) return;
    const found = getCandidates(digitsRef.current, next);
    setCandidates(found);
    setCandidateIndex(0);
    activeField()?.setValue(baseRef.current + (found[0] ?? digitsRef.current));
  }, [activeField]);

  const toggleMode = useCallback(() => {
    commit(false);
    setMode(modeRef.current === 'type' ? 'select' : 'type');
  }, [commit]);

  /** Called when the user types normally (not through T9). */
  const onPlainChange = useCallback((value: string) => {
    baseRef.current = value;
    setDigits('');
    setCandidates([]);
    setCandidateIndex(0);
  }, []);

  /** Called when a field receives focus, so a pending word stays with its field. */
  const onFocusField = useCallback((value: string) => {
    baseRef.current = value;
    setDigits('');
    setCandidates([]);
    setCandidateIndex(0);
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const key = event.key;

      // Secret code capture wins over everything, including T9 and shortcuts.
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
        if (/^[1-5]$/.test(key)) {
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
    [backspace, commit, isSecret, onCode, onLock, onShortcut, pressDigit, toggleLang, toggleMode],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return {
    mode,
    lang,
    digits,
    candidates,
    candidateIndex,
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
