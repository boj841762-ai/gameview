import { lazy, Suspense } from 'react';
import WorldEditor from './editor/WorldEditor';

const Studio = lazy(() => import('./OilpaintStudio'));
const UnityPort = lazy(() => import('./UnityPort'));

export default function App() {
  const mode = new URLSearchParams(location.search).get('mode');
  if (mode === 'unity') return <Suspense fallback={null}><UnityPort /></Suspense>;
  return mode === 'studio'
    ? <Suspense fallback={null}><Studio /></Suspense>
    : <WorldEditor />;
}
