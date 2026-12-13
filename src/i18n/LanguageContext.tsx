
import {
    createContext,
    useContext,
    useState,
    useEffect
} from 'react';

import type { ReactNode } from 'react';

import { translations } from './translations';

import type {
    AppLanguage,
    TranslationKey
} from './translations';

interface LanguageContextType {
    language: AppLanguage;
    setLanguage: (language: AppLanguage) => void;
    t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<
    LanguageContextType | undefined
>(undefined);

interface LanguageProviderProps {
    children: ReactNode;
}

export function LanguageProvider({
                                     children
                                 }: LanguageProviderProps) {

    const [language, setLanguage] = useState<AppLanguage>(() => {
        const savedLanguage = localStorage.getItem(
            'worktalk-language'
        );

        if (savedLanguage === 'ms' || savedLanguage === 'en') {
            return savedLanguage;
        }

        return 'ms';
    });

    useEffect(() => {
        localStorage.setItem(
            'worktalk-language',
            language
        );

        document.documentElement.lang = language;
    }, [language]);

    const t = (key: TranslationKey): string => {
        return translations[language][key];
    };

    return (
        <LanguageContext.Provider
            value={{
                language,
                setLanguage,
                t
            }}
        >
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);

    if (!context) {
        throw new Error(
            'useLanguage must be used within LanguageProvider'
        );
    }

    return context;
}
