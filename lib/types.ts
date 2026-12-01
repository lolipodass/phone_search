export type Engine = 'ddg' | 'google' | 'url';

export type View = 'history' | 'links' | 'secret';

export interface HistoryItem {
  id: number;
  query: string;
  engine: Engine;
  created_at: string;
}

export interface Bookmark {
  id: number;
  label: string;
  url: string;
  created_at: string;
}
