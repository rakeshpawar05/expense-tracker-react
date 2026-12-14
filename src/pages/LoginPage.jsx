import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { GlassCard } from '../components/common/GlassCard';
import { BackendWakeBanner } from '../components/common/BackendWakeBanner';
import { Lock, User, AlertCircle, ArrowRight, Eye, EyeOff, MailCheck } from 'lucide-react';
import { resendVerificationApi } from '../api/authApi';

export const LoginPage = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resendingOtp, setResendingOtp] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userName.trim() || !password) return;

    setError('');
    setUnverifiedEmail('');
    setLoading(true);

    try {
      await login({ userName: userName.trim(), password });
      navigate('/dashboard');
    } catch (err) {
      console.error('Login error:', err);
      if (err.response?.status === 403) {
        setUnverifiedEmail(userName.trim().toLowerCase());
      }
      setError(
        err.response?.data?.message ||
          'Invalid credentials. Please verify your username and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyNow = async () => {
    if (!unverifiedEmail) return;
    setResendingOtp(true);
    try {
      await resendVerificationApi({ email: unverifiedEmail });
    } catch {
      // Even if cooldown applies, direct the user to the OTP verification screen
    } finally {
      setResendingOtp(false);
      navigate(`/register?verifyEmail=${encodeURIComponent(unverifiedEmail)}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background ambient glowing orbs */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white font-bold text-2xl shadow-xl shadow-indigo-600/30 mx-auto mb-3">
            ₹
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">ExpenseFlow</h1>
          <p className="text-xs text-slate-400 mt-1">Sign in to access your financial dashboard</p>
        </div>

        <GlassCard className="p-8 border-slate-700/80 shadow-2xl">
          <BackendWakeBanner compact />
          {error && (
            <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <AlertCircle size={16} className="text-rose-400 flex-shrink-0" />
                <span>{error}</span>
              </div>
              {unverifiedEmail && (
                <Button
                  type="button"
                  variant="secondary"
                  loading={resendingOtp}
                  onClick={handleVerifyNow}
                  className="w-full py-1.5 text-xs bg-indigo-500/15 border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25"
                >
                  <MailCheck size={14} />
                  <span>Verify Email Now</span>
                </Button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-400 font-semibold mb-1.5">Email Address</label>
              <div className="relative">
                <User size={16} className="text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-slate-400 font-semibold">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock size={16} className="text-slate-500 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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
              <span>Sign In</span>
              <ArrowRight size={15} />
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800 text-center text-xs text-slate-400">
            Don't have an account?{' '}
            <Link to="/register" className="text-indigo-400 hover:text-indigo-300 font-semibold">
              Create account
            </Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
