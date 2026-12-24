import { IconContext } from '@phosphor-icons/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './components/ui';
import { requestPersistence } from './db/db';
import { SyncProvider } from './sync/SyncProvider';
import { installTracker } from './sync/tracker';
import './styles.css';

installTracker(); // prima di qualsiasi scrittura su IndexedDB
void requestPersistence();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* icone: dimensione proporzionata al testo, tratto deciso; varianti fill/duotone dove serve */}
    <IconContext.Provider value={{ size: '1.15em', weight: 'bold' }}>
    <HashRouter>
      <ToastProvider>
        <SyncProvider>
          <App />
        </SyncProvider>
      </ToastProvider>
    </HashRouter>
    </IconContext.Provider>
  </StrictMode>,
);
