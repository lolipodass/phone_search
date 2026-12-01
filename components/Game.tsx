'use client';

import useSWR from 'swr';
import { loadGame } from '@/lib/game/save';
import GameSession from './game/GameSession';

interface Props {
  onExit: () => void;
}

export default function Game({ onExit }: Props) {
  const { data } = useSWR('echo-run-save', loadGame, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    shouldRetryOnError: false,
  });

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
