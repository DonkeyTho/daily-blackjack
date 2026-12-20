import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { watchForNewBuild } from './lib/freshness.ts';
import { checkServer } from './lib/server-status.ts';

watchForNewBuild();
void checkServer();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
