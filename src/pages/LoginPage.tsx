import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, DEMO_PROFILES } from '../context/AuthContext';
import { Shield, Lock, UserCheck, ArrowRight, Radio } from 'lucide-react';
import { PrimaryButton, SecondaryButton } from '../components/common/Buttons';

export const LoginPage: React.FC = () => {
  const { switchProfile, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [selectedUid, setSelectedUid] = useState(DEMO_PROFILES[0].uid);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    await new Promise(r => setTimeout(r, 400));
    switchProfile(selectedUid);
    setIsSigningIn(false);
    navigate('/dashboard');
  };

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    await loginWithGoogle();
    setIsSigningIn(false);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#172536] flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white rounded-modal shadow-2xl border border-borderSubtle overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-[#14202E] text-white border-b border-[#2A3F58] flex items-center space-x-3">
          <div className="w-10 h-10 rounded-control bg-[#2563A6] flex items-center justify-center flex-shrink-0">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white flex items-center">
              SafeGrid AI
            </h1>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Public Safety Monitoring & Incident Platform
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-sm font-semibold text-slateText-main">Authorized Operator Authentication</h2>
            <p className="text-xs text-slateText-muted leading-relaxed">
              Sign in with your verified credentials or select an authorized shift profile for demonstration evaluation.
            </p>
          </div>

          {/* Quick Demo Shift Profile Selector */}
          <div className="space-y-2 pt-2">
            <label className="block text-[11px] font-semibold text-slateText-muted uppercase tracking-wider">
              Select Operator Clearance Profile
            </label>
            <div className="space-y-1.5">
              {DEMO_PROFILES.map(prof => (
                <div
                  key={prof.uid}
                  onClick={() => setSelectedUid(prof.uid)}
                  className={`p-3 rounded-control border cursor-pointer transition-all flex items-center justify-between text-xs ${
                    selectedUid === prof.uid
                      ? 'border-brand-primary bg-blue-50/60 shadow-sm'
                      : 'border-borderSubtle bg-white hover:border-slate-300'
                  }`}
                >
                  <div>
                    <span className="font-semibold text-slateText-main block">{prof.displayName}</span>
                    <span className="text-[11px] text-slateText-muted">{prof.email}</span>
                  </div>
                  <span className="font-mono text-[10px] uppercase font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                    {prof.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 space-y-2">
            <PrimaryButton
              onClick={handleSignIn}
              isLoading={isSigningIn}
              className="w-full py-2.5"
            >
              Enter Command Center <ArrowRight className="w-4 h-4 ml-1.5" />
            </PrimaryButton>

            <SecondaryButton
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="w-full py-2"
            >
              Sign In with Google SSO (Simulated)
            </SecondaryButton>
          </div>

          {/* Compliance & Ethical Notice */}
          <div className="p-3 bg-slate-50 border border-borderSubtle rounded-control text-[11px] text-slateText-muted leading-relaxed space-y-1">
            <p className="font-semibold text-slateText-main flex items-center">
              <Lock className="w-3.5 h-3.5 mr-1 text-[#237A57]" />
              Restricted Government / Municipal Access
            </p>
            <p>
              This workstation is protected by cryptographically sealed audit logging. All interactions are monitored and recorded under public safety accountability guidelines.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
