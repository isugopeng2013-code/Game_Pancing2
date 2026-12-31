import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker immediately for offline & mobile Home Screen installability
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
