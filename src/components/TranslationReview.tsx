import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { backTranslateText } from '../services/translationService';
import type { TargetLanguage } from '../services/translationService';
import { romanizeText } from '../services/romanization';

// Session-only cache to reduce duplicate calls when switching UI language or
// opening the same instruction. Failed lookups remain retryable.
const cache = new Map<string, Promise<string>>();
function request(key: string, text: string, source: TargetLanguage, target: 'ms' | 'en') {
    let pending = cache.get(key);
    if (!pending) {
        if (cache.size >= 100) cache.delete(cache.keys().next().value!);
        pending = backTranslateText(text, source, target);
        cache.set(key, pending);
        void pending.catch(() => { if (cache.get(key) === pending) cache.delete(key); });
    }
    return pending;
}

export default function TranslationReview({ text, source }: { text: string; source: TargetLanguage }) {
    const { language } = useLanguage();
    const ms = language === 'ms';
    const key = JSON.stringify([text, source, language]);
    const [result, setResult] = useState<{ key: string; text: string | null } | null>(null);
    const [retry, setRetry] = useState(0);
    const [busy, setBusy] = useState(true);
    const romanized = romanizeText(text, source);
    const current = result?.key === key ? result : null;
    useEffect(() => {
        let active = true;
        setBusy(true);
        void request(key, text, source, language).then(value => {
            if (active) setResult({ key, text: value });
        }).catch(() => {
            if (active) setResult({ key, text: null });
        }).finally(() => {
            if (active) setBusy(false);
        });
        return () => { active = false; };
    }, [key, text, source, language, retry]);

    return <div className="rounded-xl border border-blue-100 bg-white p-4 space-y-4">
        <div>
            <p className="text-xs font-bold text-blue-700">{ms ? 'Romanisasi (huruf Rumi)' : 'Romanization (Latin letters)'}</p>
            {romanized ? <p className="text-base mt-1 break-words text-[#142B45]">{romanized}</p> : <p className="text-sm mt-1 text-slate-500">{ms ? 'Romanisasi tidak tersedia untuk teks ini.' : 'Romanization is unavailable for this text.'}</p>}
            <p className="text-xs mt-1 text-slate-500">{source === 'id' ? (ms ? 'Bahasa Indonesia menggunakan tulisan Rumi.' : 'Indonesian already uses Latin script.') : (ms ? 'Transliterasi anggaran, bukan sebutan tepat.' : 'Approximate transliteration, not exact pronunciation.')}</p>
        </div>
        <div className="border-t border-slate-100 pt-3">
            <p className="text-xs font-bold text-blue-700">{ms ? 'Terjemahan balik · Bahasa Melayu' : 'Back translation · English'}</p>
            {busy || !current ? <p className="mt-2 flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin"/>{ms ? 'Menterjemah balik…' : 'Translating back…'}</p>
                : current.text ? <p className="text-base mt-1 break-words text-[#142B45]">{current.text}</p>
                : <div className="text-sm mt-1 text-amber-800 flex flex-wrap items-center gap-2">{ms ? 'Terjemahan balik tidak tersedia.' : 'Back translation unavailable.'}<button type="button" onClick={() => setRetry(n => n + 1)} className="inline-flex items-center gap-1 font-bold text-blue-700"><RefreshCw size={15}/>{ms ? 'Cuba lagi' : 'Retry'}</button></div>}
            <p className="text-xs mt-2 text-slate-500">{ms ? 'Diterjemah semula daripada bahasa pekerja untuk membantu semakan. Ini bukan jaminan ketepatan.' : 'Translated back from the worker’s language to assist review. This does not guarantee accuracy.'}</p>
        </div>
    </div>;
}
