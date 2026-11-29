import { lazy, Suspense } from 'react';
import WorldEditor from './editor/WorldEditor';

const Studio = lazy(() => import('./OilpaintStudio'));

export default function App() {
  return new URLSearchParams(location.search).get('mode') === 'studio'
    ? <Suspense fallback={null}><Studio /></Suspense>
    : <WorldEditor />;
}
