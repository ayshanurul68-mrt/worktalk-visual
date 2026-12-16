import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle, Loader2, AlertCircle, Users, Search } from 'lucide-react';
import { useWorkers } from '../hooks/useWorkers';
import type { Worker } from '../hooks/useWorkers';
import { useLanguage } from '../i18n/LanguageContext';
import { categoryName } from '../services/workCategories';
import type { WorkCategory } from '../services/workCategories';

interface WorkerSelectionProps {
    category: WorkCategory;
    onSelect: (worker: Worker) => void;
    onBack: () => void;
}

const languageNames = {
    bn: { ms: 'Bengali', en: 'Bengali', native: 'বাংলা' },
    my: { ms: 'Myanmar', en: 'Burmese', native: 'မြန်မာဘာသာ' },
    ne: { ms: 'Nepal', en: 'Nepali', native: 'नेपाली' },
    id: { ms: 'Bahasa Indonesia', en: 'Indonesian', native: 'Bahasa Indonesia' },
} as const;

export default function WorkerSelection({ category, onSelect, onBack }: WorkerSelectionProps) {
    const { workers, loading, error } = useWorkers(category);
    const { language, t } = useLanguage();
    const [query, setQuery] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const ms = language === 'ms';
    const selectedWorker = workers.find(worker => worker.id === selectedId);
    const workerName = (worker: Worker) => worker.full_name.trim() || (ms ? 'Pekerja tanpa nama' : 'Unnamed worker');
    const filteredWorkers = workers.filter(worker => workerName(worker).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    const initials = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase() || '?';

    return (
        <section className="w-full max-w-5xl mx-auto space-y-6">
            <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-[#142B45] shadow-sm hover:bg-slate-100">
                <ArrowLeft size={18} /> {t('back')}
            </button>
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#142B45]">{t('selectWorker')}</h1>
                <p className="mt-2 text-sm text-slate-500">{t('selectWorkerDesc')}</p><span className="inline-flex mt-3 rounded-lg bg-blue-100 text-blue-800 px-3 py-1.5 text-sm font-bold">{categoryName(category, language)}</span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 font-bold text-[#142B45]"><Users size={20} className="text-blue-600" /> {t('workerList')}</h2>
                    <span className="text-sm text-slate-500">{!loading && !error && `${workers.length} ${ms ? 'pekerja aktif' : 'active workers'}`}</span>
                </div>
                <div className="relative">
                    <Search size={19} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={t('searchWorker')} placeholder={t('searchWorker')} className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-12 pr-4 text-sm outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500" />
                </div>
                {loading && <div role="status" className="flex items-center justify-center gap-2 py-12 text-slate-500"><Loader2 size={22} className="animate-spin" /> {t('loading')}</div>}
                {error && <div role="alert" className="flex items-center gap-3 rounded-xl bg-red-50 border border-red-200 p-4 text-red-700"><AlertCircle size={20} className="shrink-0" /> {t('loadError')}</div>}
                {!loading && !error && filteredWorkers.length === 0 && (
                    <div className="py-12 text-center">
                        <Users size={40} className="mx-auto text-slate-400 mb-3" />
                        <h3 className="font-bold text-[#142B45]">{t('noWorkers')}</h3>
                        <p className="text-sm text-slate-500 mt-2">{workers.length === 0 ? (ms ? 'Tiada pekerja aktif dalam bidang ini.' : 'There are no active workers in this category.') : (ms ? 'Cuba cari menggunakan nama lain.' : 'Try searching for another name.')}</p>
                    </div>
                )}
                {!loading && !error && <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredWorkers.map(worker => {
                        const selected = worker.id === selectedId;
                        const name = workerName(worker);
                        const lang = languageNames[worker.preferred_language];
                        return (
                            <button key={worker.id} type="button" aria-pressed={selected} onClick={() => setSelectedId(worker.id)} className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${selected ? 'border-teal-500 bg-teal-50' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
                                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-bold ${selected ? 'bg-teal-600 text-white' : 'bg-blue-100 text-blue-700'}`}>{initials(name)}</span>
                                <span className="flex-1 min-w-0">
                                    <span className="block font-bold text-[#142B45] break-words">{name}</span>
                                    <span className="block text-sm text-slate-600">{categoryName(worker.work_category, language)}</span>
                                    <span className="block text-xs text-slate-600 mt-1">{lang[language]} · {lang.native}</span>
                                </span>
                                {selected ? <CheckCircle size={23} className="text-teal-600 shrink-0" /> : <span className="w-5 h-5 rounded-full border-2 border-slate-300 shrink-0" />}
                            </button>
                        );
                    })}
                </div>}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">{t('recipient')}</p>
                    <p className="font-bold text-[#142B45] break-words">{selectedWorker ? workerName(selectedWorker) : (ms ? 'Belum dipilih' : 'Not selected')}</p>
                    {selectedWorker && <p className="text-sm text-slate-500">{t('targetLanguage')}: {languageNames[selectedWorker.preferred_language][language]}</p>}
                </div>
                <button type="button" disabled={!selectedWorker || loading || !!error} onClick={() => { if (selectedWorker && !loading && !error) onSelect(selectedWorker); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 transition-colors">
                    {ms ? 'Teruskan ke arahan' : 'Continue to instruction'} <ArrowRight size={19} />
                </button>
            </div>
        </section>
    );
}
