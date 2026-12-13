import { useState } from 'react';
import type { FormEvent } from 'react';
import {
    Mail,
    Lock,
    Eye,
    EyeOff,
    User,
    Wrench,
    Loader2,
    AlertCircle,
    CheckCircle,
    UserCheck,
    HardHat
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';

export default function Auth() {
    const { language } = useLanguage();
    const tr = (ms: string, en: string) => language === 'ms' ? ms : en;
    const messages: Record<string, string> = {
        "If an account exists for this email, a password reset link will be sent. Please check your inbox.": "Jika akaun wujud untuk e-mel ini, pautan tetapan semula kata laluan akan dihantar. Sila semak peti masuk anda.",
        "Unable to send reset link. Please try again.": "Pautan tetapan semula tidak dapat dihantar. Sila cuba lagi.",
        "Please enter your full name.": "Sila masukkan nama penuh anda.",
        "Please select your user role.": "Sila pilih peranan pengguna.",
        "Password must contain at least 8 characters.": "Kata laluan mesti mengandungi sekurang-kurangnya 8 aksara.",
        "Passwords do not match.": "Kata laluan tidak sepadan.",
        "Registration successful! Please check your email to verify your account before signing in.": "Pendaftaran berjaya! Sila semak e-mel untuk mengesahkan akaun sebelum log masuk.",
        "Registration successful!": "Pendaftaran berjaya!",
        "Login successful!": "Log masuk berjaya!",
        "Something went wrong. Please try again.": "Ralat berlaku. Sila cuba lagi.",
        "Invalid login credentials": "E-mel atau kata laluan tidak sah.",
        "Email not confirmed": "E-mel belum disahkan.",
        "Email rate limit exceeded": "Had penghantaran e-mel telah dicapai. Sila cuba lagi kemudian.",
        "User already registered": "Pengguna telah berdaftar."
    };
    const displayMessage = (value: string) => language === 'en' ? value : messages[value] ?? messages['Something went wrong. Please try again.'];
    const [isRegister, setIsRegister] = useState(false);
    const [isForgot, setIsForgot] = useState(false);
    const [fullName, setFullName] = useState('');
    const [role, setRole] = useState<'supervisor' | 'worker' | ''>('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        setError('');
        setMessage('');

        if (isForgot) {
            setLoading(true);
            try {
                const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                    redirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href + '?reset-password=1'                });
                if (error) throw error;
                setMessage('If an account exists for this email, a password reset link will be sent. Please check your inbox.');
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Unable to send reset link. Please try again.');
            } finally {
                setLoading(false);
            }
            return;
        }

        if (isRegister && !fullName.trim()) {
            setError('Please enter your full name.');
            return;
        }

        if (isRegister && !role) {
            setError('Please select your user role.');
            return;
        }

        if (password.length < 8) {
            setError('Password must contain at least 8 characters.');
            return;
        }

        if (isRegister && password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);

        try {
            if (isRegister) {
                const { data, error } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                    options: {
                        data: {
                            full_name: fullName.trim(),
                            role: role
                        }
                    }
                });

                if (error) throw error;

// Reset registration form
                setFullName('');
                setRole('');
                setEmail('');
                setPassword('');
                setConfirmPassword('');
                setShowPassword(false);

// Return to login page
                setIsRegister(false);

// Display success message
                if (!data.session) {
                    setMessage(
                        'Registration successful! Please check your email to verify your account before signing in.'
                    );
                } else {
                    setMessage('Registration successful!');
                }
            } else {
                const { error } = await supabase.auth.signInWithPassword({
                    email: email.trim(),
                    password
                });

                if (error) throw error;

                setMessage('Login successful!');
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Something went wrong. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    };

    const switchMode = () => {
        setIsRegister(!isRegister);
        setRole('');
        setError('');
        setMessage('');
        setPassword('');
        setConfirmPassword('');
    };

    const inputStyle =
        'w-full rounded-xl border border-slate-200 bg-slate-50 ' +
        'py-3 pl-11 pr-4 text-sm outline-none ' +
        'focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

    return (
        <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4 sm:p-8">

            <div className="w-full max-w-5xl bg-white rounded-3xl shadow-xl overflow-hidden grid lg:grid-cols-[0.85fr_1fr]">

                {/* Header */}
                <div className="bg-[#142B45] px-8 py-9 text-center text-white lg:row-span-2 lg:flex lg:flex-col lg:justify-center lg:px-12">

                    <div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center shadow-lg">
                        <Wrench size={38} />
                    </div>

                    <h1 className="text-3xl font-extrabold">
                        WorkTalk{' '}
                        <span className="text-teal-400">Visual</span>
                    </h1>

                    <p className="text-sm text-slate-300 mt-2">
                        {tr("Faham arahan, mudah berkomunikasi", "Understand instructions, communicate easily")}
                    </p>
                </div>

                {/* Authentication Form */}
                <div className="p-6 sm:p-10">
                    <div className="flex justify-end mb-6"><LanguageSwitcher /></div>

                    <h2 className="text-2xl font-bold text-[#142B45]">
                        {isForgot ? tr("Lupa kata laluan?", "Forgot Password?") : isRegister ? tr("Daftar akaun", "Create an account") : tr("Selamat kembali!", "Welcome back!")}
                    </h2>

                    <p className="text-sm text-slate-500 mt-2 mb-6">
                        {isForgot
                            ? tr("Masukkan e-mel untuk menerima pautan tetapan semula kata laluan.", "Enter your email to receive a password reset link.")
                            : isRegister
                                ? tr("Daftar untuk mula menggunakan WorkTalk Visual.", "Register to start using WorkTalk Visual.")
                                : tr("Log masuk untuk meneruskan ke WorkTalk Visual.", "Sign in to continue to WorkTalk Visual.")}
                    </p>

                    {error && (
                        <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-600 rounded-xl p-3 mb-4 text-sm">
                            <AlertCircle size={18} className="shrink-0" />
                            <span>{displayMessage(error)}</span>
                        </div>
                    )}

                    {message && (
                        <div role="status" className="flex items-start gap-2 bg-green-50 border border-green-200 text-green-700 rounded-xl p-3 mb-4 text-sm">
                            <CheckCircle size={18} className="shrink-0" />
                            <span>{displayMessage(message)}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <fieldset disabled={loading} className="space-y-4 min-w-0">

                            {isRegister && (
                                <div>
                                    <label htmlFor="fullName" className="block text-sm font-semibold text-[#142B45] mb-2">
                                        {tr("Nama penuh", "Full Name")}
                                    </label>

                                    <div className="relative">
                                        <User className="absolute left-3.5 top-3.5 text-slate-400" size={19} />

                                        <input
                                            id="fullName"
                                            type="text"
                                            placeholder={tr("Masukkan nama penuh", "Enter your full name")}
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            className={inputStyle}
                                            autoComplete="name"
                                            required
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label htmlFor="email" className="block text-sm font-semibold text-[#142B45] mb-2">
                                    {tr("Alamat e-mel", "Email Address")}
                                </label>

                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-3.5 text-slate-400" size={19} />

                                    <input
                                        id="email"
                                        type="email"
                                        placeholder={tr("Masukkan e-mel", "Enter your email")}
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className={inputStyle}
                                        autoComplete="email"
                                        required
                                    />
                                </div>
                            </div>

                            {!isForgot && (
                                <div>
                                    <label htmlFor="password" className="block text-sm font-semibold text-[#142B45] mb-2">
                                        {tr("Kata laluan", "Password")}
                                    </label>

                                    <div className="relative">
                                        <Lock className="absolute left-3.5 top-3.5 text-slate-400" size={19} />

                                        <input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder={tr("Masukkan kata laluan", "Enter your password")}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className={`${inputStyle} !pr-12`}
                                            autoComplete={isRegister ? 'new-password' : 'current-password'}
                                            minLength={8}
                                            required
                                        />

                                        <button
                                            type="button"
                                            aria-label={showPassword ? tr("Sembunyikan kata laluan", "Hide password") : tr("Paparkan kata laluan", "Show password")}
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-4 top-3.5 text-slate-400 hover:text-slate-700"
                                        >
                                            {showPassword
                                                ? <EyeOff size={19} />
                                                : <Eye size={19} />}
                                        </button>
                                    </div>

                                    {isRegister && (
                                        <p className="text-xs text-slate-400 mt-1.5">
                                            {tr("Minimum 8 aksara.", "Minimum 8 characters.")}
                                        </p>
                                    )}
                                </div>
                            )}

                            {isRegister && (
                                <div>
                                    <label htmlFor="confirmPassword" className="block text-sm font-semibold text-[#142B45] mb-2">
                                        {tr("Sahkan kata laluan", "Confirm Password")}
                                    </label>

                                    <div className="relative">
                                        <Lock className="absolute left-3.5 top-3.5 text-slate-400" size={19} />

                                        <input
                                            id="confirmPassword"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder={tr("Sahkan kata laluan anda", "Confirm your password")}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className={inputStyle}
                                            autoComplete="new-password"
                                            required
                                        />
                                    </div>
                                </div>
                            )}

                            {isRegister && (
                                <fieldset disabled={loading}>
                                    <legend className="block text-sm font-semibold text-[#142B45] mb-2">
                                        {tr("Daftar sebagai", "Register as")}
                                    </legend>
                                    <div className="grid grid-cols-2 gap-3">
                                        {(['supervisor', 'worker'] as const).map((option) => {
                                            const selected = role === option;
                                            const Icon = option === 'supervisor' ? UserCheck : HardHat;
                                            return (
                                                <label key={option} className={`relative cursor-pointer rounded-xl border p-3 transition-colors ${selected ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-100' : 'border-slate-200 bg-slate-50 hover:border-slate-400'}`}>
                                                    <input type="radio" name="role" value={option}
                                                           checked={selected} onChange={() => setRole(option)}
                                                           required className="absolute right-3 top-3 accent-teal-600" />
                                                    <Icon size={25} className={selected ? 'text-teal-600 mb-2' : 'text-slate-500 mb-2'} />
                                                    <span className="block text-sm font-bold text-[#142B45]">
                                                    {option === 'supervisor' ? tr("Penyelia", "Supervisor") : tr("Pekerja", "Worker")}
                                                </span>
                                                    <span className="block text-xs text-slate-500 mt-1">
                                                    {option === 'supervisor' ? tr("Cipta arahan", "Create instructions") : tr("Terima arahan", "Receive instructions")}
                                                </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                    <p className="text-xs text-slate-500 mt-2">Your role will be saved to your account.</p>
                                </fieldset>
                            )}

                            {!isRegister && !isForgot && (
                                <div className="text-right">
                                    <button type="button" disabled={loading}
                                            onClick={() => {
                                                setIsForgot(true);
                                                setError('');
                                                setMessage('');
                                                setPassword('');
                                                setShowPassword(false);
                                            }}
                                            className="text-sm font-semibold text-blue-600 hover:underline">
                                        {tr("Lupa kata laluan?", "Forgot Password?")}
                                    </button>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2"
                            >
                                {loading && (
                                    <Loader2 size={19} className="animate-spin" />
                                )}

                                {loading
                                    ? tr("Sila tunggu...", "Please wait...")
                                    : isForgot
                                        ? tr("Hantar pautan tetapan semula", "Send Reset Link")
                                        : isRegister
                                            ? tr("Daftar akaun", "Create Account")
                                            : tr("Log masuk", "Sign In")}
                            </button>
                        </fieldset>
                    </form>

                    <div className="border-t border-slate-100 mt-6 pt-6 text-center text-sm text-slate-500">

                        {isForgot ? '' : isRegister
                            ? tr("Sudah mempunyai akaun?", "Already have an account?")
                            : tr("Belum mempunyai akaun?", "Don't have an account?")}

                        <button
                            type="button"
                            onClick={() => {
                                if (isForgot) {
                                    setIsForgot(false);
                                    setError('');
                                    setMessage('');
                                } else switchMode();
                            }}
                            disabled={loading}
                            className="ml-2 text-blue-600 font-bold hover:underline disabled:opacity-60"
                        >
                            {isForgot ? tr("Kembali ke log masuk", "Back to Sign In") : isRegister ? tr("Log masuk", "Sign In") : tr("Daftar", "Register")}
                        </button>
                    </div>

                </div>

                <div className="bg-slate-50 border-t border-slate-100 py-4 text-center lg:col-start-2">
                    <p className="text-xs text-slate-400">
                        © 2026 WorkTalk Visual
                    </p>
                </div>

            </div>
        </div>
    );
}
