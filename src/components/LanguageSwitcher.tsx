
import { useLanguage } from '../i18n/LanguageContext';

export default function LanguageSwitcher() {
    const { language, setLanguage } = useLanguage();

    return (
        <div
            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1"
            role="group"
            aria-label={language === 'ms' ? 'Pilihan bahasa' : 'Language selection'}
        >
            <button
                type="button"
                onClick={() => setLanguage('ms')}
                aria-pressed={language === 'ms'}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                    language === 'ms'
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'text-slate-500 hover:bg-white'
                }`}
            >
                BM
            </button>

            <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                    language === 'en'
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'text-slate-500 hover:bg-white'
                }`}
            >
                EN
            </button>
        </div>
    );
}
