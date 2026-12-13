import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Loader2, Wrench } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import Auth from './Auth';
import ResetPassword from './ResetPassword';

interface AuthGuardProps {
    children: ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
    const { language } = useLanguage();
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);
    const [isRecovery, setIsRecovery] = useState(
        () => sessionStorage.getItem('passwordRecovery') === 'true'
    );

    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            setSession(session);

            if (event === 'PASSWORD_RECOVERY') {
                sessionStorage.setItem('passwordRecovery', 'true');
                setIsRecovery(true);
            }

            if (event === 'SIGNED_OUT' || !session) {
                sessionStorage.removeItem('passwordRecovery');
                setIsRecovery(false);
            }

            setLoading(false);
        });

        return () => subscription.unsubscribe();
    }, []);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
                <div role="status" aria-live="polite" className="w-full max-w-sm flex flex-col items-center text-center gap-4">
                    <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#142B45] via-blue-600 to-teal-500 text-white flex items-center justify-center shadow-lg">
                        <Wrench size={36} aria-hidden="true" />
                    </div>
                    <h1 className="text-2xl font-extrabold text-[#142B45]">
                        WorkTalk <span className="text-teal-600">Visual</span>
                    </h1>
                    <div className="flex items-center justify-center gap-2 text-sm font-medium text-slate-600">
                        <Loader2 size={20} className="animate-spin text-blue-600" aria-hidden="true" />
                        <span>{language === 'ms' ? 'Sedang menyemak sesi anda...' : 'Checking your session...'}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                        {language === 'ms' ? 'Sila tunggu sebentar.' : 'Please wait a moment.'}
                    </p>
                </div>
            </div>
        );
    }

    if (isRecovery && session) return <ResetPassword />;
    if (!session) return <Auth />;
    return <>{children}</>;
}
