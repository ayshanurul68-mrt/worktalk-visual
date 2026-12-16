import { useEffect, useState } from 'react';
import { Phone, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';

export default function SupervisorContact({ supervisorId }: { supervisorId: string }) {
    const { language } = useLanguage();
    const ms = language === 'ms';
    const [phone, setPhone] = useState('');
    const [storedPhone, setStoredPhone] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<'' | 'load' | 'invalid' | 'save'>('');
    const [saved, setSaved] = useState<'' | 'updated' | 'removed'>('');

    useEffect(() => {
        let active = true;
        void (async () => {
            const { data, error: dbError } = await supabase.from('worktalk_supervisor_contacts')
                .select('phone').eq('supervisor_id', supervisorId).maybeSingle();
            if (!active) return;
            if (dbError) setError('load'); else setStoredPhone(data?.phone ?? '');
            setLoading(false);
        })();
        return () => { active = false; };
    }, [supervisorId]);

    const save = async (remove = false) => {
        if (saving || loading || error === 'load') return;
        const normalized = phone.trim().replace(/[\s()-]/g, '');
        if (!remove && !/^\+[1-9]\d{7,14}$/.test(normalized)) {
            setError('invalid'); setSaved(''); return;
        }
        if (remove && (!storedPhone || !window.confirm(ms ? 'Buang nombor telefon yang disimpan?' : 'Remove the saved phone number?'))) return;
        setSaving(true); setError(''); setSaved('');
        try {
            const result = remove
                ? await supabase.from('worktalk_supervisor_contacts').delete().eq('supervisor_id', supervisorId)
                : await supabase.from('worktalk_supervisor_contacts').upsert({ supervisor_id: supervisorId, phone: normalized });
            if (result.error) throw result.error;
            setStoredPhone(remove ? '' : normalized);
            setPhone(''); setSaved(remove ? 'removed' : 'updated');
        } catch {
            setError('save');
        } finally { setSaving(false); }
    };

    return <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm space-y-3">
        <h2 className="font-bold flex items-center gap-2"><Phone size={20} className="text-blue-600"/>{ms ? 'Nombor telefon penyelia' : 'Supervisor phone number'}</h2>
        <p className="text-sm text-slate-600">{ms ? 'Pilihan. Nombor ini hanya diberikan kepada pekerja yang menerima arahan daripada anda dan meminta penjelasan. Kos panggilan biasa mungkin dikenakan.' : 'Optional. Only workers receiving your instructions who request clarification can access this number. Normal call charges may apply.'}</p>
        {!loading && error !== 'load' && storedPhone && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div>
                <p className="text-xs text-slate-500">{ms ? 'Nombor yang disimpan' : 'Saved phone number'}</p>
                <p className="text-sm font-semibold">•••• {storedPhone.slice(-4)}</p>
            </div>
            <button type="button" disabled={saving} onClick={()=>void save(true)} className="text-sm font-semibold text-red-700 hover:underline disabled:opacity-50">{ms ? 'Buang nombor' : 'Remove number'}</button>
        </div>}
        <label htmlFor="supervisor-phone" className="block font-semibold text-sm">{ms ? 'Nombor antarabangsa' : 'International phone number'}</label>
        <input id="supervisor-phone" type="tel" autoComplete="tel" placeholder="+60123456789" value={phone} disabled={loading || saving || error === 'load'}
            onChange={event=>{setPhone(event.target.value);setSaved('');setError('');}} className="w-full rounded-xl border border-slate-300 p-3"/>
        <p className="text-xs text-slate-500">{ms ? 'Masukkan nombor baharu untuk menggantikan nombor yang disimpan.' : 'Enter a new number to replace the saved number.'}</p>
        {error && <p role="alert" className="text-red-700 text-sm">{error === 'invalid'
            ? (ms ? 'Gunakan format antarabangsa, contoh +60123456789.' : 'Use international format, e.g. +60123456789.')
            : (ms ? 'Nombor tidak dapat dimuatkan atau disimpan. Cuba lagi.' : 'Unable to load or save the number. Try again.')}</p>}
        {saved && <p role="status" className="text-green-700 text-sm">{saved === 'removed' ? (ms ? 'Nombor telefon telah dibuang.' : 'Phone number removed.') : (ms ? 'Nombor telefon dikemas kini.' : 'Phone number updated.')}</p>}
        <button type="button" disabled={loading || saving || error === 'load' || !phone.trim()} onClick={()=>void save()} className="rounded-xl bg-blue-600 text-white font-bold px-5 py-3 flex items-center gap-2 disabled:opacity-50">
            {saving && <Loader2 size={18} className="animate-spin"/>}{ms ? 'Simpan nombor' : 'Save number'}
        </button>
    </section>;
}
