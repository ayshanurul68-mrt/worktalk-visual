import { useState } from 'react';
import type { FormEvent } from 'react';
import {
    Lock,
    Eye,
    EyeOff,
    Loader2,
    AlertCircle,
    LockKeyhole,
    CheckCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';

export default function ResetPassword() {
    const { language } = useLanguage();
    const tr = (ms: string, en: string) => language === 'ms' ? ms : en;
    const errors: Record<string, [string, string]> = {
        short: ['Kata laluan mesti mengandungi sekurang-kurangnya 8 aksara.', 'Password must contain at least 8 characters.'],
        mismatch: ['Kata laluan tidak sepadan.', 'Passwords do not match.'],
        update: ['Gagal mengemas kini kata laluan. Sila cuba lagi atau minta pautan baharu.', 'Unable to update password. Please try again or request a new link.'],
        logout: ['Gagal log keluar. Sila cuba lagi.', 'Unable to sign out. Please try again.']
    };
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    const handleResetPassword = async (
        e: FormEvent<HTMLFormElement>
    ) => {
        e.preventDefault();
        setError('');

        if (password.length < 8) {
            setError('short');
            return;
        }

        if (password !== confirmPassword) {
            setError('mismatch');
            return;
        }

        setLoading(true);

        try {
            const { error } = await supabase.auth.updateUser({
                password: password
            });

            if (error) throw error;

            setSuccess(true);
            setPassword('');
            setConfirmPassword('');
        } catch (err) {
            console.error(err);
            setError('update');
        } finally {
            setLoading(false);
        }
    };

    const handleBackToLogin = async () => {
        setLoading(true);
        setError('');

        try {
            const { error } = await supabase.auth.signOut();

            if (error) throw error;

            window.location.replace(
                new URL(import.meta.env.BASE_URL, window.location.origin).href
            );        } catch (err) {
            console.error(err);
            setError('logout');
        } finally {
            setLoading(false);
        }
    };

    const inputStyle =
        'w-full rounded-xl border border-slate-200 bg-slate-50 ' +
        'py-3 pl-11 pr-12 text-sm outline-none ' +
        'focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

    return (
        <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4 sm:p-8">

            <div className="w-full max-w-5xl bg-white rounded-3xl shadow-xl overflow-hidden grid lg:grid-cols-[0.85fr_1fr]">

                {/* Header */}
                <div className="bg-[#142B45] px-8 py-9 text-center text-white lg:row-span-2 lg:flex lg:flex-col lg:justify-center lg:px-12">

                    <div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center shadow-lg">
                        <LockKeyhole size={38} />
                    </div>

                    <h1 className="text-3xl font-extrabold">
                        WorkTalk <span className="text-teal-400">Visual</span>
                    </h1>

                    <p className="text-sm text-slate-300 mt-2">
                        {tr("Faham arahan, mudah berkomunikasi", "Understand instructions, communicate easily")}
                    </p>
                </div>

                {/* Content */}
                <div className="p-6 sm:p-10">
                    <div className="flex justify-end mb-6"><LanguageSwitcher /></div>

                    {error && (
                        <div
                            role="alert"
                            className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 mb-4 text-sm"
                        >
                            <AlertCircle size={18} className="shrink-0" />
                            <span>{tr(...(errors[error] ?? errors.update))}</span>
                        </div>
                    )}

                    {success ? (
                        <div className="text-center space-y-5">

                            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto">
                                <CheckCircle
                                    size={42}
                                    className="text-green-600"
                                />
                            </div>

                            <h2 className="text-2xl font-bold text-[#142B45]">
                                {tr("Kata laluan dikemas kini!", "Password Updated!")}
                            </h2>

                            <p className="text-sm text-slate-500">
                                {tr("Kata laluan anda berjaya dikemas kini. Anda kini boleh log masuk menggunakan kata laluan baharu.", "Your password has been successfully updated. You can now sign in using your new password.")}
                            </p>

                            <button
                                type="button"
                                onClick={handleBackToLogin}
                                disabled={loading}
                                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition-colors"
                            >
                                {loading
                                    ? tr("Sila tunggu...", "Please wait...")
                                    : tr("Kembali ke log masuk", "Back to Sign In")}
                            </button>

                        </div>
                    ) : (
                        <>
                            <h2 className="text-2xl font-bold text-[#142B45]">
                                {tr("Cipta kata laluan baharu", "Create New Password")}
                            </h2>

                            <p className="text-sm text-slate-500 mt-2 mb-6">
                                {tr("Masukkan kata laluan baharu untuk akaun anda.", "Enter a new password for your account.")}
                            </p>

                            <form
                                onSubmit={handleResetPassword}
                                className="space-y-4"
                            >

                                {/* New Password */}
                                <div>
                                    <label
                                        htmlFor="newPassword"
                                        className="block text-sm font-semibold text-[#142B45] mb-2"
                                    >
                                        {tr("Kata laluan baharu", "New Password")}
                                    </label>

                                    <div className="relative">

                                        <Lock
                                            className="absolute left-3.5 top-3.5 text-slate-400"
                                            size={19}
                                        />

                                        <input
                                            id="newPassword"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder={tr("Masukkan kata laluan baharu", "Enter new password")}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            disabled={loading}
                                            className={inputStyle}
                                            autoComplete="new-password"
                                            minLength={8}
                                            required
                                        />

                                        <button
                                            type="button"
                                            aria-label={showPassword ? tr("Sembunyikan kata laluan", "Hide password") : tr("Papar kata laluan", "Show password")}
                                            onClick={() => setShowPassword(!showPassword)}
                                            disabled={loading}
                                            className="absolute right-4 top-3.5 text-slate-400 hover:text-slate-700"
                                        >
                                            {showPassword
                                                ? <EyeOff size={19} />
                                                : <Eye size={19} />}
                                        </button>

                                    </div>

                                    <p className="text-xs text-slate-400 mt-1.5">
                                        {tr("Minimum 8 aksara.", "Minimum 8 characters.")}
                                    </p>
                                </div>

                                {/* Confirm Password */}
                                <div>
                                    <label
                                        htmlFor="confirmNewPassword"
                                        className="block text-sm font-semibold text-[#142B45] mb-2"
                                    >
                                        {tr("Sahkan kata laluan baharu", "Confirm New Password")}
                                    </label>

                                    <div className="relative">

                                        <Lock
                                            className="absolute left-3.5 top-3.5 text-slate-400"
                                            size={19}
                                        />

                                        <input
                                            id="confirmNewPassword"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder={tr("Sahkan kata laluan baharu", "Confirm new password")}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            disabled={loading}
                                            className={inputStyle}
                                            autoComplete="new-password"
                                            minLength={8}
                                            required
                                        />

                                    </div>
                                </div>

                                {/* Submit Button */}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2"
                                >
                                    {loading && (
                                        <Loader2
                                            size={19}
                                            className="animate-spin"
                                        />
                                    )}

                                    {loading
                                        ? tr("Sedang mengemas kini kata laluan...", "Updating password...")
                                        : tr("Kemas kini kata laluan", "Update Password")}
                                </button>

                            </form>
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="bg-slate-50 border-t border-slate-100 py-4 text-center">
                    <p className="text-xs text-slate-400">
                        © 2026 WorkTalk Visual
                    </p>
                </div>

            </div>
        </div>
    );
}
