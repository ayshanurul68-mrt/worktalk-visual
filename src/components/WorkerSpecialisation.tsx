import { useState } from 'react';
import { HardHat, Zap, Building2, Wrench, CheckCircle2, Loader2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';
import UserProfile from './UserProfile';
import { supabase } from '../lib/supabase';
import type { Profile } from '../hooks/useProfile';
import { WORK_CATEGORIES } from '../services/workCategories';
import type { WorkCategory } from '../services/workCategories';

const icons = { elektrik: Zap, pembinaan: Building2, paip: Wrench };

export default function WorkerSpecialisation({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
    const { language } = useLanguage();
    const ms = language === 'ms';
    const [category, setCategory] = useState<WorkCategory | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(false);

    const save = async () => {
        if (!category || saving) return;
        setSaving(true);
        setError(false);
        try {
            const { data, error: dbError } = await supabase.from('profiles')
                .update({ work_category: category }).eq('id', profile.id).is('work_category', null).select('*').single();
            if (dbError) throw dbError;
            onSaved(data as Profile);
        } catch {
            setError(true);
        } finally {
            setSaving(false);
        }
    };

    return <div className="min-h-screen bg-[#F3F6FA] text-[#142B45]">
        <header className="bg-[#142B45] border-b-4 border-amber-400 text-white p-4 flex items-center justify-between gap-2">
            <strong>WorkTalk <span className="text-amber-400">Visual</span></strong>
            <div className="flex items-center gap-2"><LanguageSwitcher/><UserProfile/></div>
        </header>
        <main className="max-w-xl mx-auto px-4 py-10">
            <section className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
                <HardHat size={34} className="text-amber-600"/>
                <h1 className="text-2xl font-extrabold">{ms ? 'Pilih bidang pekerjaan' : 'Choose your work specialisation'}</h1>
                <p className="text-sm text-slate-600">{ms ? 'Pilih bidang kerja utama anda untuk menerima tugasan yang berkaitan. Pilihan ini disimpan dalam akaun anda.' : 'Choose your main work category to receive relevant instructions. Your choice is saved to your account.'}</p>
                <fieldset className="space-y-2" disabled={saving}>
                    <legend className="sr-only">{ms ? 'Bidang pekerjaan' : 'Work specialisation'}</legend>
                    {WORK_CATEGORIES.map(item => {
                        const Icon = icons[item.id];
                        return <label key={item.id} className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer ${category === item.id ? 'bg-amber-50 border-amber-500' : 'border-slate-200'}`}>
                            <Icon size={23} className="text-blue-600"/>
                            <span className="font-semibold flex-1">{item[language]}</span>
                            <input type="radio" name="work-category" value={item.id} checked={category === item.id} onChange={()=>setCategory(item.id)} className="accent-amber-600"/>
                        </label>;
                    })}
                </fieldset>
                {error && <p role="alert" className="text-red-700 text-sm">{ms ? 'Tidak dapat menyimpan bidang. Muat semula atau cuba lagi.' : 'Unable to save your category. Refresh or try again.'}</p>}
                <button type="button" onClick={()=>void save()} disabled={!category || saving} className="w-full rounded-xl bg-blue-600 text-white font-bold py-3.5 flex items-center justify-center gap-2 disabled:opacity-50">
                    {saving ? <Loader2 size={19} className="animate-spin"/> : <CheckCircle2 size={19}/>}
                    {ms ? 'Simpan dan teruskan' : 'Save and continue'}
                </button>
            </section>
        </main>
    </div>;
}
