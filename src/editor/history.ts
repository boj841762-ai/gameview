import { useCallback, useReducer } from 'react';
import type { Project } from './project';

type Entry = { doc: Project; label: string; key?: string; at: number };
type State = { previous: Entry[]; current: Entry; next: Entry[] };
type Event = { type: 'edit'; edit: (p: Project) => Project; label: string; key?: string; at: number } | { type: 'undo' | 'redo' | 'finish' };

function reduce(s: State, e: Event): State {
  if (e.type === 'finish') return { ...s, current: { ...s.current, key: undefined } };
  if (e.type === 'undo') {
    const last = s.previous.at(-1);
    return last ? { previous: s.previous.slice(0, -1), current: { ...last, key: undefined }, next: [s.current, ...s.next] } : s;
  }
  if (e.type === 'redo') {
    const [first, ...next] = s.next;
    return first ? { previous: [...s.previous, s.current], current: { ...first, key: undefined }, next } : s;
  }
  if (e.type !== 'edit') return s;
  const doc = e.edit(s.current.doc);
  if (doc === s.current.doc) return s;
  const group = e.key && e.key === s.current.key && e.at - s.current.at < 1000;
  return { previous: group ? s.previous : [...s.previous.slice(-79), s.current], current: { doc, label: e.label, key: e.key, at: e.at }, next: [] };
}

export function useProjectHistory(load: () => Project) {
  const [state, dispatch] = useReducer(reduce, undefined, () => ({ previous: [], current: { doc: load(), label: '', at: 0 }, next: [] }));
  const edit = useCallback((change: (p: Project) => Project, label: string, key?: string) => dispatch({ type: 'edit', edit: change, label, key, at: Date.now() }), []);
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const redo = useCallback(() => dispatch({ type: 'redo' }), []);
  const finish = useCallback(() => dispatch({ type: 'finish' }), []);
  return { state, edit, undo, redo, finish };
}