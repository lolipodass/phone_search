'use client';

import { useEffect, useState } from 'react';
import { loadGame, type LoadResult } from '@/lib/game/save';
import GameSession from './game/GameSession';

interface Props {
  onExit: () => void;
}

/** Keep the loaded save across tab switches so we never show a stale empty game. */
let cached: LoadResult | null = null;

export default function Game({ onExit }: Props) {
  const [data, setData] = useState<LoadResult | null>(cached);

  useEffect(() => {
    if (cached) {
      setData(cached);
      return;
    }
    let alive = true;
    void loadGame().then((result) => {
      cached = result;
      if (alive) setData(result);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!data) {
    return (
      <section className="game" aria-label="Echo Run" aria-busy="true">
        <div className="g-loading" role="status">
          Loading save…
        </div>
      </section>
    );
  }

  return <GameSession initial={data} onExit={onExit} />;
}
