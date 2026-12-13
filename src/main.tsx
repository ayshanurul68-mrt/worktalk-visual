import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import AuthGuard from './components/AuthGuard';
import { LanguageProvider } from './i18n/LanguageContext';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <LanguageProvider>
            <AuthGuard>
                <App />
            </AuthGuard>
        </LanguageProvider>
    </StrictMode>
);