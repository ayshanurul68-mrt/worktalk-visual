import { useState } from 'react';
import type { FormEvent } from 'react';
import {
    Mail,
    Lock,
    Eye,
    EyeOff,
    User,
    MessageSquareCode,
    ArrowRight,
    Languages,
    BookOpen,
    Loader2,
    AlertCircle,
    CheckCircle,
    UserCheck,
    HardHat
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';
import { WORK_CATEGORIES } from '../services/workCategories';
import type { WorkCategory } from '../services/workCategories';

export default function Auth() {
    const { language } = useLanguage();
    const tr = (ms: string, en: string) => language === 'ms' ? ms : en;
    const messages: Record<string, string> = {
        "If an account exists for this email, a password reset link will be sent. Please check your inbox.": "Jika akaun wujud untuk e-mel ini, pautan tetapan semula kata laluan akan dihantar. Sila semak peti masuk anda.",
        "Unable to send reset link. Please try again.": "Pautan tetapan semula tidak dapat dihantar. Sila cuba lagi.",
        "Please enter your full name.": "Sila masukkan nama penuh anda.",
        "Please select your user role.": "Sila pilih peranan pengguna.",
        "Please select your work specialisation.": "Sila pilih bidang pekerjaan anda.",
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
    const [workCategory, setWorkCategory] = useState<WorkCategory | ''>('');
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
                    redirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href + '?reset-password=1'
                });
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

        if (isRegister && role === 'worker' && !workCategory) {
            setError('Please select your work specialisation.');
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
                            role: role,
                            work_category: role === 'worker' ? workCategory : null
                        }
                    }
                });

                if (error) throw error;

// Reset registration form
                setFullName('');
                setRole('');
                setWorkCategory('');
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
        setWorkCategory('');
        setError('');
        setMessage('');
        setPassword('');
        setConfirmPassword('');
        setShowPassword(false);
    };

    const inputStyle =
        'w-full rounded-xl border border-slate-200 bg-white ' +
        'py-3.5 pl-11 pr-4 text-base sm:text-sm text-[#142B45] outline-none transition-colors ' +
        'placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

    const heroImage = import.meta.env.BASE_URL + 'images/worktalk-team.webp';

    return (
        <div className="min-h-screen bg-[#F3F6FA] text-[#142B45] flex items-center justify-center p-3 sm:p-8">
            <div className="w-full max-w-6xl bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid lg:grid-cols-[0.95fr_1.05fr]">

                {/* Brand and worksite communication visual */}
                <section className="bg-[#142B45] text-white border-t-4 border-amber-400 p-5 sm:p-7 lg:p-9 lg:row-span-2 flex flex-col gap-5 lg:gap-7">
                    <div className="flex items-center gap-3">
                        <span className="rounded-xl bg-amber-400 text-[#142B45] p-3 shadow-sm shrink-0">
                            <MessageSquareCode size={27} />
                        </span>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">
                                WorkTalk <span className="text-amber-400">Visual</span>
                            </h1>
                            <p className="text-xs text-slate-300 mt-1">
                                {tr('Komunikasi di tapak kerja', 'Worksite communication')}
                            </p>
                        </div>
                    </div>

                    <div className="relative rounded-2xl overflow-hidden min-h-[165px] sm:min-h-[230px] lg:min-h-[320px] lg:flex-1 bg-[#1D3B5F]">
                        <img
                            src={heroImage}
                            alt={tr('Dua pekerja menggunakan tablet di tapak pembinaan', 'Two workers using a tablet at a construction site')}
                            className="absolute inset-0 w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#142B45]/50 via-transparent to-transparent" />
                    </div>

                    <div>
                        <h2 className="text-xl sm:text-3xl font-extrabold leading-tight">
                            {tr('Fahami arahan.', 'Understand instructions.')}
                            <span className="block text-amber-300 mt-1">{tr('Berkomunikasi dengan jelas.', 'Communicate clearly.')}</span>
                        </h2>
                        <p className="text-sm text-slate-300 leading-relaxed mt-3">
                            {tr('Hubungkan penyelia dan pekerja melalui arahan berbilang bahasa serta rujukan visual.', 'Connect supervisors and workers through multilingual instructions and visual references.')}
                        </p>
                    </div>

                    <div className="hidden lg:grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-white/10 border border-white/10 p-3.5">
                            <Languages size={23} className="text-amber-300 mb-2" />
                            <p className="font-semibold text-sm">{tr('Terjemahan arahan', 'Instruction translation')}</p>
                        </div>
                        <div className="rounded-xl bg-white/10 border border-white/10 p-3.5">
                            <BookOpen size={23} className="text-amber-300 mb-2" />
                            <p className="font-semibold text-sm">{tr('Kamus visual', 'Visual dictionary')}</p>
                        </div>
                    </div>
                </section>

                {/* Authentication Form */}
                <div className="p-5 sm:p-9 lg:p-11 flex flex-col justify-center min-w-0">
                    <div className="flex items-center justify-end mb-6">
                        <LanguageSwitcher />
                    </div>

                    <div className="mb-7">
                        <h2 className="text-2xl sm:text-3xl leading-tight font-extrabold text-[#142B45]">
                            {isForgot ? tr("Lupa kata laluan?", "Forgot Password?") : isRegister ? tr("Daftar akaun", "Create an account") : tr("Selamat kembali!", "Welcome back!")}
                        </h2>
                        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                            {isForgot
                                ? tr("Masukkan e-mel untuk menerima pautan tetapan semula kata laluan.", "Enter your email to receive a password reset link.")
                                : isRegister
                                    ? tr("Daftar untuk mula menggunakan WorkTalk Visual.", "Register to start using WorkTalk Visual.")
                                    : tr("Log masuk untuk meneruskan ke WorkTalk Visual.", "Sign in to continue to WorkTalk Visual.")}
                        </p>
                    </div>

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
                                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={19} />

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
                                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={19} />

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
                                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={19} />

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
                                            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-[#142B45] rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500"
                                        >
                                            {showPassword
                                                ? <EyeOff size={19} />
                                                : <Eye size={19} />}
                                        </button>
                                    </div>

                                    {isRegister && (
                                        <p className="text-xs text-slate-600 mt-1.5">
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
                                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={19} />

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
                                                <label key={option} className={`relative cursor-pointer rounded-xl border p-3 transition-colors ${selected ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-100' : 'border-slate-200 bg-white hover:border-blue-300'}`}>
                                                    <input type="radio" name="role" value={option}
                                                           checked={selected} onChange={() => { setRole(option); setWorkCategory(''); }}
                                                           required className="absolute right-3 top-3 accent-amber-600" />
                                                    <Icon size={25} className={selected ? 'text-amber-700 mb-2' : 'text-slate-500 mb-2'} />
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
                                    <p className="text-xs text-slate-500 mt-2">{tr('Peranan akan disimpan dalam akaun anda.', 'Your role will be saved to your account.')}</p>
                                </fieldset>
                            )}

                            {isRegister && role === 'worker' && (
                                <fieldset>
                                    <legend className="block text-sm font-semibold text-[#142B45] mb-2">
                                        {tr('Bidang pekerjaan', 'Work specialisation')}
                                    </legend>
                                    <div className="grid gap-2">
                                        {WORK_CATEGORIES.map(category => (
                                            <label key={category.id} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${workCategory === category.id ? 'bg-amber-50 border-amber-500' : 'bg-white border-slate-200'}`}>
                                                <input type="radio" name="workCategory" value={category.id} checked={workCategory === category.id} onChange={() => setWorkCategory(category.id)} className="accent-amber-600" required />
                                                <span className="text-sm font-semibold">{category[language]}</span>
                                            </label>
                                        ))}
                                    </div>
                                    <p className="mt-2 text-xs text-slate-600">{tr('Pilih bidang kerja utama anda. Penyelia akan memilih pekerja mengikut bidang ini.', 'Choose your main work category. Supervisors will select workers by this category.')}</p>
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
                                className="w-full bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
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
                                {!loading && <ArrowRight size={18} />}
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
                    <p className="text-xs text-slate-500">
                        © 2026 WorkTalk Visual
                    </p>
                </div>

            </div>
        </div>
    );
}

