import type { Engine } from './types';

export const ENGINES: Engine[] = ['ddg', 'google', 'url'];

export const ENGINE_LABEL: Record<Engine, string> = {
  ddg: 'DDG',
  google: 'G',
  url: 'URL',
};
