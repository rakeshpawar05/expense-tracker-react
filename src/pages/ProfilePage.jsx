import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getUserProfileApi,
  updateUserProfileApi,
  updatePasswordApi,
  sendProfileEmailVerificationApi,
  requestEmailChangeApi,
  verifyProfileEmailApi,
} from '../api/authApi';
import { GlassCard } from '../components/common/GlassCard';
import { Button } from '../components/common/Button';
import { QueryErrorCard, InlineErrorBanner } from '../components/common/QueryErrorCard';
import { getApiErrorMessage } from '../utils/queryInvalidation';
import {
  User,
  Mail,
  Lock,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Receipt,
  CalendarSync,
  Eye,
  EyeOff,
  AlertTriangle,
  MailCheck,
  KeyRound,
  RefreshCw,
  Bell,
} from 'lucide-react';

export const ProfilePage = () => {
  const { userDetails, updateUserName, updateAuthSession } = useAuth();
  const queryClient = useQueryClient();

  const [nameInput, setNameInput] = useState(userDetails?.name || '');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const [emailStep, setEmailStep] = useState('idle'); // 'idle' | 'verify_otp' | 'change_form' | 'change_otp'
  const [pendingEmail, setPendingEmail] = useState('');
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailChangePassword, setEmailChangePassword] = useState('');
  const [showEmailChangePassword, setShowEmailChangePassword] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');
  const [alertsSuccess, setAlertsSuccess] = useState('');
  const [alertsError, setAlertsError] = useState('');

  useEffect(() => {
    if (emailCooldown <= 0) return;
    const timer = setInterval(() => {
      setEmailCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [emailCooldown]);

  const {
    data: profile,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['userProfile', userDetails?.userId],
    queryFn: async () => {
      const res = await getUserProfileApi(userDetails.userId);
      return res.data;
    },
    enabled: Boolean(userDetails?.userId),
  });

  useEffect(() => {
    if (profile?.name) {
      setNameInput(profile.name);
    }
  }, [profile?.name]);

  const updateProfileMutation = useMutation({
    mutationFn: (payload) => updateUserProfileApi(userDetails.userId, payload),
    onSuccess: (res) => {
      setProfileError('');
      const updatedName = res.data?.name || nameInput.trim();
      updateUserName(updatedName);
      queryClient.setQueryData(['userProfile', userDetails?.userId], res.data);
      setProfileSuccess('Profile name updated successfully.');
      setTimeout(() => setProfileSuccess(''), 4000);
    },
    onError: (err) => {
      setProfileSuccess('');
      setProfileError(getApiErrorMessage(err, 'Failed to update profile. Please try again.'));
    },
  });

  const updatePasswordMutation = useMutation({
    mutationFn: (payload) => updatePasswordApi(userDetails.userId, payload),
    onSuccess: () => {
      setPasswordError('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated successfully.');
      setTimeout(() => setPasswordSuccess(''), 4000);
    },
    onError: (err) => {
      setPasswordSuccess('');
      setPasswordError(getApiErrorMessage(err, 'Failed to update password. Please try again.'));
    },
  });

  const sendVerifyEmailMutation = useMutation({
    mutationFn: () => sendProfileEmailVerificationApi(userDetails.userId),
    onSuccess: () => {
      setEmailError('');
      setEmailSuccess('');
      setPendingEmail(displayEmail);
      setEmailOtp('');
      setEmailStep('verify_otp');
      setEmailCooldown(30);
    },
    onError: (err) => {
      setEmailError(getApiErrorMessage(err, 'Failed to send verification OTP.'));
    },
  });

  const requestEmailChangeMutation = useMutation({
    mutationFn: (payload) => requestEmailChangeApi(userDetails.userId, payload),
    onSuccess: (_, variables) => {
      setEmailError('');
      setEmailSuccess('');
      setPendingEmail(variables.newEmail.trim().toLowerCase());
      setEmailOtp('');
      setEmailStep('change_otp');
      setEmailCooldown(30);
    },
    onError: (err) => {
      setEmailError(getApiErrorMessage(err, 'Failed to initiate email change.'));
    },
  });

  const verifyEmailOtpMutation = useMutation({
    mutationFn: (payload) => verifyProfileEmailApi(userDetails.userId, payload),
    onSuccess: (res) => {
      setEmailError('');
      const { profile: updatedProfile, token, message } = res.data || {};
      if (updatedProfile) {
        updateAuthSession({
          email: updatedProfile.email,
          token,
        });
        queryClient.setQueryData(['userProfile', userDetails?.userId], updatedProfile);
      }
      setEmailStep('idle');
      setPendingEmail('');
      setNewEmailInput('');
      setEmailChangePassword('');
      setEmailOtp('');
      setEmailSuccess(message || 'Email verified successfully.');
      setTimeout(() => setEmailSuccess(''), 5000);
    },
    onError: (err) => {
      setEmailError(getApiErrorMessage(err, 'Invalid or expired OTP code.'));
    },
  });

  const updateAlertPrefsMutation = useMutation({
    mutationFn: (payload) =>
      updateUserProfileApi(userDetails.userId, {
        name: profile?.name || userDetails?.name || 'User',
        ...payload,
      }),
    onSuccess: (res) => {
      setAlertsError('');
      queryClient.setQueryData(['userProfile', userDetails?.userId], res.data);
      setAlertsSuccess('Email notification preferences saved.');
      setTimeout(() => setAlertsSuccess(''), 3500);
    },
    onError: (err) => {
      setAlertsSuccess('');
      setAlertsError(getApiErrorMessage(err, 'Failed to update alert preferences.'));
    },
  });

  const handleRequestEmailChangeSubmit = (e) => {
    e.preventDefault();
    setEmailError('');
    setEmailSuccess('');
    if (!newEmailInput.trim() || !emailChangePassword) {
      setEmailError('New email and current password are required.');
      return;
    }
    requestEmailChangeMutation.mutate({
      newEmail: newEmailInput.trim(),
      currentPassword: emailChangePassword,
    });
  };

  const handleVerifyEmailOtpSubmit = (e) => {
    e.preventDefault();
    setEmailError('');
    const cleanedOtp = emailOtp.trim();
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setEmailError('Please enter the 6-digit numeric OTP.');
      return;
    }
    verifyEmailOtpMutation.mutate({
      email: pendingEmail,
      otp: cleanedOtp,
    });
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setProfileError('Name must be at least 2 characters.');
      return;
    }
    updateProfileMutation.mutate({ name: trimmed });
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('New password must be different from your current password.');
      return;
    }

    updatePasswordMutation.mutate({ currentPassword, newPassword });
  };

  const displayName = profile?.name || userDetails?.name || 'User';
  const displayEmail = profile?.email || userDetails?.email || '';
  const isNameUnchanged = nameInput.trim() === (profile?.name || userDetails?.name || '').trim();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-lg font-bold text-white tracking-tight">Profile & Security</h1>
        <p className="text-xs text-slate-400">
          Manage your personal details and keep your account password secure
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-32 rounded-2xl glass-card border border-slate-800/80" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-64 rounded-2xl glass-card border border-slate-800/80" />
            <div className="h-64 rounded-2xl glass-card border border-slate-800/80" />
          </div>
        </div>
      ) : isError ? (
        <QueryErrorCard
          title="Could not load profile"
          message="Unable to fetch your account details. Please try again."
          onRetry={refetch}
        />
      ) : (
        <>
          {/* Profile Summary Banner */}
          <GlassCard className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white font-extrabold text-xl uppercase shadow-lg shadow-indigo-600/30 flex-shrink-0">
                {displayName.charAt(0)}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-white truncate">{displayName}</h2>
                {displayEmail && (
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 truncate">
                      <Mail size={13} className="text-indigo-400 flex-shrink-0" />
                      <span className="truncate">{displayEmail}</span>
                    </p>
                    {profile?.emailVerified ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                        <CheckCircle2 size={11} />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-300">
                        <AlertTriangle size={11} />
                        Not Verified
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 flex-shrink-0">
              <div className="px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <Calendar size={11} className="text-indigo-400" />
                  <span>Months</span>
                </div>
                <p className="text-sm font-bold text-white font-mono mt-0.5">
                  {profile?.totalMonths ?? 0}
                </p>
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <Receipt size={11} className="text-emerald-400" />
                  <span>Expenses</span>
                </div>
                <p className="text-sm font-bold text-white font-mono mt-0.5">
                  {profile?.totalExpenses ?? 0}
                </p>
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                  <CalendarSync size={11} className="text-purple-400" />
                  <span>Subs</span>
                </div>
                <p className="text-sm font-bold text-white font-mono mt-0.5">
                  {profile?.totalSubscriptions ?? 0}
                </p>
              </div>
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Personal Information Card */}
            <GlassCard className="p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/80">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center">
                    <User size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Personal Information</h3>
                    <p className="text-[11px] text-slate-400">Update how your name appears in the app</p>
                  </div>
                </div>

                <InlineErrorBanner message={profileError} onDismiss={() => setProfileError('')} />

                {profileSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                    <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0" />
                    <span>{profileSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleProfileSubmit} className="space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-400 font-medium mb-1.5">Full Name *</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={50}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 font-medium mb-1.5">Email Address</label>
                    <input
                      type="email"
                      readOnly
                      disabled
                      value={displayEmail}
                      className="w-full bg-slate-900/50 border border-slate-800 rounded-xl px-3.5 py-2.5 text-slate-400 cursor-not-allowed"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Used as your sign-in email address.
                    </p>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      type="submit"
                      disabled={isNameUnchanged || !nameInput.trim()}
                      loading={updateProfileMutation.isPending}
                    >
                      Save Name
                    </Button>
                  </div>
                </form>
              </div>
            </GlassCard>

            {/* Change Password Card */}
            <GlassCard className="p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/80">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center">
                    <ShieldCheck size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Change Password</h3>
                    <p className="text-[11px] text-slate-400">Verify your current password to set a new one</p>
                  </div>
                </div>

                <InlineErrorBanner message={passwordError} onDismiss={() => setPasswordError('')} />

                {passwordSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                    <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <form onSubmit={handlePasswordSubmit} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block text-slate-400 font-medium mb-1.5">Current Password *</label>
                    <div className="relative">
                      <Lock size={15} className="text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type={showCurrent ? 'text' : 'password'}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent((prev) => !prev)}
                        aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                        className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 p-0.5"
                      >
                        {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-400 font-medium mb-1.5">New Password *</label>
                    <div className="relative">
                      <Lock size={15} className="text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type={showNew ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((prev) => !prev)}
                        aria-label={showNew ? 'Hide new password' : 'Show new password'}
                        className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 p-0.5"
                      >
                        {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-400 font-medium mb-1.5">Confirm New Password *</label>
                    <div className="relative">
                      <Lock size={15} className="text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type={showConfirm ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((prev) => !prev)}
                        aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                        className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 p-0.5"
                      >
                        {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      type="submit"
                      disabled={!currentPassword || !newPassword || !confirmPassword}
                      loading={updatePasswordMutation.isPending}
                    >
                      Update Password
                    </Button>
                  </div>
                </form>
              </div>
            </GlassCard>
          </div>

          {/* Email Verification & Update Card */}
          <GlassCard className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center">
                  <MailCheck size={17} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Email Verification &amp; Recovery Address</h3>
                  <p className="text-[11px] text-slate-400">
                    Keep a verified email so OTP password recovery always reaches your inbox
                  </p>
                </div>
              </div>

              {emailStep === 'idle' && (
                <div className="flex flex-wrap items-center gap-2">
                  {!profile?.emailVerified && (
                    <Button
                      type="button"
                      variant="primary"
                      loading={sendVerifyEmailMutation.isPending}
                      onClick={() => sendVerifyEmailMutation.mutate()}
                    >
                      <MailCheck size={14} />
                      <span>Verify Email</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setEmailError('');
                      setEmailSuccess('');
                      setEmailStep('change_form');
                    }}
                  >
                    Change Email
                  </Button>
                </div>
              )}
            </div>

            <InlineErrorBanner message={emailError} onDismiss={() => setEmailError('')} />

            {emailSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0" />
                <span>{emailSuccess}</span>
              </div>
            )}

            {emailStep === 'idle' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
                <span>
                  Current sign-in email:{' '}
                  <span className="text-slate-200 font-medium">{displayEmail}</span>
                </span>
                {!profile?.emailVerified && (
                  <span className="text-amber-300 text-[11px]">
                    Verify this email or switch to an active inbox before using Forgot Password.
                  </span>
                )}
              </div>
            )}

            {emailStep === 'change_form' && (
              <form onSubmit={handleRequestEmailChangeSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-400 font-medium mb-1.5">New Email Address *</label>
                  <div className="relative">
                    <Mail size={15} className="text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={newEmailInput}
                      onChange={(e) => setNewEmailInput(e.target.value)}
                      placeholder="newname@example.com"
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 font-medium mb-1.5">Current Password *</label>
                  <div className="relative">
                    <Lock size={15} className="text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type={showEmailChangePassword ? 'text' : 'password'}
                      required
                      value={emailChangePassword}
                      onChange={(e) => setEmailChangePassword(e.target.value)}
                      placeholder="Confirm current password"
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmailChangePassword((prev) => !prev)}
                      aria-label={showEmailChangePassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 p-0.5"
                    >
                      {showEmailChangePassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div className="md:col-span-2 flex items-center justify-end gap-2.5">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setEmailStep('idle');
                      setEmailError('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={requestEmailChangeMutation.isPending}
                    disabled={!newEmailInput.trim() || !emailChangePassword}
                  >
                    Send Verification OTP
                  </Button>
                </div>
              </form>
            )}

            {(emailStep === 'verify_otp' || emailStep === 'change_otp') && (
              <form onSubmit={handleVerifyEmailOtpSubmit} className="space-y-3.5 text-xs">
                <p className="text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 rounded-xl px-3.5 py-2.5">
                  Enter the 6-digit OTP sent to <span className="font-semibold text-white">{pendingEmail}</span>.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1 max-w-xs">
                    <KeyRound size={15} className="text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={emailOtp}
                      onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-white tracking-[0.35em] font-semibold placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <Button type="submit" loading={verifyEmailOtpMutation.isPending}>
                      Confirm OTP
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setEmailStep('idle');
                        setEmailOtp('');
                        setEmailError('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    disabled={
                      emailCooldown > 0 ||
                      sendVerifyEmailMutation.isPending ||
                      requestEmailChangeMutation.isPending
                    }
                    onClick={() => {
                      if (emailStep === 'verify_otp') {
                        sendVerifyEmailMutation.mutate();
                      } else {
                        requestEmailChangeMutation.mutate({
                          newEmail: pendingEmail,
                          currentPassword: emailChangePassword,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 disabled:text-slate-500 disabled:cursor-not-allowed font-medium"
                  >
                    <RefreshCw size={13} />
                    <span>
                      {emailCooldown > 0 ? `Resend OTP in ${emailCooldown}s` : 'Resend OTP'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </GlassCard>

          {/* Opt-In Email Alert Preferences */}
          <GlassCard className="p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800/80">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center">
                <Bell size={17} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Email Notifications &amp; Alerts</h3>
                <p className="text-[11px] text-slate-400">
                  Opt in to Brevo email alerts for category budgets and upcoming subscription renewals
                </p>
              </div>
            </div>

            <InlineErrorBanner message={alertsError} onDismiss={() => setAlertsError('')} />

            {alertsSuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0" />
                <span>{alertsSuccess}</span>
              </div>
            )}

            {!profile?.emailVerified && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5">
                Verify your email address above so alert emails can be delivered.
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
                <div>
                  <span className="text-white font-semibold block">Category Budget Alerts (80% &amp; 100%)</span>
                  <span className="text-[11px] text-slate-400">
                    Receive a one-time alert per month when spending crosses 80% or 100% of a category cap.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(profile?.budgetAlertsEnabled)}
                  disabled={updateAlertPrefsMutation.isPending}
                  onChange={(e) =>
                    updateAlertPrefsMutation.mutate({ budgetAlertsEnabled: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                />
              </label>

              <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
                <div>
                  <span className="text-white font-semibold block">Subscription Renewal Reminders</span>
                  <span className="text-[11px] text-slate-400">
                    Get notified 2–3 days before opted-in recurring bills or EMIs renew.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(profile?.subscriptionRemindersEnabled)}
                  disabled={updateAlertPrefsMutation.isPending}
                  onChange={(e) =>
                    updateAlertPrefsMutation.mutate({ subscriptionRemindersEnabled: e.target.checked })
                  }
                  className="mt-0.5 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                />
              </label>
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
};
