import { useEffect, useState, useRef } from 'react';
import type { User } from '@supabase/supabase-js';
import { UserRound, Mail, LogOut, X, Loader2, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';

export default function UserProfile() {
    const { language, t } = useLanguage();
    const tr = (ms: string, en: string) => language === 'ms' ? ms : en;
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<{ full_name: string; role: 'supervisor' | 'worker' | null } | null>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [confirmLogout, setConfirmLogout] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
        });
        return () => subscription.unsubscribe();
    }, []);

    useEffect(() => {
        let active = true;
        setProfile(null);
        if (user?.id) {
            void (async () => {
                const { data, error } = await supabase.from('profiles')
                    .select('full_name, role').eq('id', user.id).single();
                if (active && !error) setProfile(data);
            })();
        }
        return () => { active = false; };
    }, [user?.id]);

    useEffect(() => {
        const element = dialog.current;
        if (isOpen && element && !element.open) element.showModal();
        if (!isOpen && element?.open) element.close();
    }, [isOpen]);

    const close = () => {
        if (loading) return;
        setIsOpen(false);
        setConfirmLogout(false);
        setError(false);
    };
    const handleLogout = async () => {
        if (loading) return;
        setLoading(true);
        setError(false);
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            setIsOpen(false);
        } catch (err) {
            console.error('Sign out failed', err);
            setError(true);
        } finally {
            setLoading(false);
        }
    };
    const fullName = profile?.full_name || user?.user_metadata?.full_name || tr('Pengguna WorkTalk', 'WorkTalk User');
    const initials = String(fullName).trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0).toUpperCase()).join('') || 'W';
    const role = profile?.role ? t(profile.role) : tr('Belum tersedia', 'Unavailable');

    return (
        <>
            <button type="button" aria-label={t('profile')} title={t('profile')}
                    onClick={() => { setError(false); setConfirmLogout(false); setIsOpen(true); }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-[#142B45] ring-2 ring-white hover:bg-blue-200 transition-colors">
                {initials}
            </button>
            <dialog ref={dialog} aria-labelledby="profile-title"
                    onCancel={event => { event.preventDefault(); close(); }}
                    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-white p-0 text-slate-800 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
                <header className="relative bg-[#142B45] px-6 py-7 text-center text-white">
                    <button type="button" aria-label={t('close')} onClick={close} disabled={loading}
                            className="absolute right-4 top-4 rounded-lg p-2 hover:bg-white/10 disabled:opacity-50"><X size={20} /></button>
                    <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-teal-500 text-2xl font-bold">{initials}</div>
                    <h2 id="profile-title" className="text-xl font-bold">{t('profile')}</h2>
                    <p className="mt-1 text-sm text-slate-300">{tr('Akaun WorkTalk Visual', 'WorkTalk Visual account')}</p>
                </header>
                <div className="space-y-4 p-6">
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <UserRound size={21} className="shrink-0 text-blue-600" />
                        <div className="min-w-0"><p className="text-xs text-slate-500">{t('fullName')}</p><p className="break-words font-semibold">{fullName}</p></div>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <Mail size={21} className="shrink-0 text-teal-600" />
                        <div className="min-w-0"><p className="text-xs text-slate-500">{t('email')}</p><p className="break-all font-semibold">{user?.email || tr('Tidak tersedia', 'Unavailable')}</p></div>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <ShieldCheck size={21} className="shrink-0 text-blue-600" />
                        <div><p className="text-xs text-slate-500">{t('accountRole')}</p><p className="font-semibold">{role}</p></div>
                    </div>
                    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{tr('Gagal log keluar. Sila cuba lagi.', 'Unable to sign out. Please try again.')}</p>}
                    {confirmLogout ? (
                        <div className="space-y-3 border-t border-slate-200 pt-4">
                            <p className="text-sm font-semibold">{tr('Adakah anda pasti mahu log keluar?', 'Are you sure you want to log out?')}</p>
                            <div className="grid grid-cols-2 gap-3">
                                <button type="button" disabled={loading} onClick={() => { setConfirmLogout(false); setError(false); }} className="rounded-xl border border-slate-200 p-3 text-sm font-semibold disabled:opacity-50">{t('cancel')}</button>
                                <button type="button" disabled={loading} onClick={() => void handleLogout()} className="flex items-center justify-center gap-2 rounded-xl bg-red-600 p-3 text-sm font-semibold text-white disabled:opacity-50">{loading && <Loader2 size={16} className="animate-spin" />}{loading ? t('loading') : t('logout')}</button>
                            </div>
                        </div>
                    ) : (
                        <button type="button" onClick={() => setConfirmLogout(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 font-semibold text-red-700 hover:bg-red-100"><LogOut size={19} />{t('logout')}</button>
                    )}
                </div>
            </dialog>
        </>
    );
}
