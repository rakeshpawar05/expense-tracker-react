import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { registerApi, verifyEmailApi, resendVerificationApi } from '../api/authApi';
import { Button } from '../components/common/Button';
import { GlassCard } from '../components/common/GlassCard';
import {
  Lock,
  User,
  Mail,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
} from 'lucide-react';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialVerifyEmail = searchParams.get('verifyEmail') || '';

  const [step, setStep] = useState(initialVerifyEmail ? 'otp' : 'form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(initialVerifyEmail);
  const [registeredEmail, setRegisteredEmail] = useState(initialVerifyEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialVerifyEmail ? 30 : 0);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState(
    initialVerifyEmail
      ? `Enter the 6-digit verification code sent to ${initialVerifyEmail}.`
      : ''
  );
  const [success, setSuccess] = useState(false);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password) return;
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    setInfoMessage('');
    setLoading(true);

    try {
      const res = await registerApi({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      const targetEmail = res.data?.email || email.trim().toLowerCase();
      setRegisteredEmail(targetEmail);
      setStep('otp');
      setOtp('');
      setCooldown(30);
      setInfoMessage(`We sent a 6-digit verification code to ${targetEmail}.`);
    } catch (err) {
      console.error('Registration error:', err);
      setError(
        err.response?.data?.message ||
          'Failed to register account. Please check your details.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanedOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setError('Please enter the 6-digit numeric OTP.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await verifyEmailApi({
        email: registeredEmail,
        otp: cleanedOtp,
      });
      setSuccess(true);
      setInfoMessage('');
      redirectTimerRef.current = setTimeout(() => navigate('/'), 1800);
    } catch (err) {
      console.error('OTP verify error:', err);
      setError(
        err.response?.data?.message || 'Invalid or expired OTP code. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!registeredEmail || cooldown > 0) return;
    setError('');
    setResending(true);

    try {
      await resendVerificationApi({ email: registeredEmail });
      setCooldown(30);
      setInfoMessage(`A fresh 6-digit verification code has been sent to ${registeredEmail}.`);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Could not resend verification code. Please try again.'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 -right-32 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -left-32 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white font-bold text-2xl shadow-xl shadow-indigo-600/30 mx-auto mb-3">
            ₹
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            {step === 'form' ? 'Create Account' : 'Verify Your Email'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {step === 'form'
              ? 'Join ExpenseFlow to start smart wealth tracking'
              : 'Confirm your email address to activate your account'}
          </p>
        </div>

        <GlassCard className="p-8 border-slate-700/80 shadow-2xl">
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-2.5 text-xs text-rose-300">
              <AlertCircle size={16} className="text-rose-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && !success && (
            <div className="mb-5 p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center gap-2.5 text-xs text-indigo-300">
              <Mail size={16} className="text-indigo-400 flex-shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-300">
              <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
              <span>Email verified! Redirecting to sign in...</span>
            </div>
          )}

          {step === 'form' ? (
            <form onSubmit={handleRegisterSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1.5">Full Name</label>
                <div className="relative">
                  <User size={16} className="text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rakesh Pawar"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail size={16} className="text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1.5">Password</label>
                <div className="relative">
                  <Lock size={16} className="text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 p-0.5"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <Button type="submit" variant="primary" loading={loading} className="w-full py-2.5 mt-2">
                <span>Send Verification OTP</span>
                <ArrowRight size={15} />
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1.5">
                  6-Digit Verification Code
                </label>
                <div className="relative">
                  <KeyRound size={16} className="text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-white tracking-[0.35em] font-semibold placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={loading}
                disabled={success}
                className="w-full py-2.5"
              >
                <span>Verify &amp; Activate Account</span>
                <CheckCircle2 size={15} />
              </Button>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending || cooldown > 0 || success}
                  className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 disabled:text-slate-500 disabled:cursor-not-allowed font-medium"
                >
                  <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
                  <span>
                    {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setError('');
                    setInfoMessage('');
                  }}
                  className="text-slate-400 hover:text-slate-200 font-medium"
                >
                  Edit email
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-800 text-center text-xs text-slate-400">
            Already have an account?{' '}
            <Link to="/" className="text-indigo-400 hover:text-indigo-300 font-semibold">
              Sign in
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
