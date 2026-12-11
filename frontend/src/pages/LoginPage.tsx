import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Lock, User, AlertCircle, ArrowRight } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('operator');
  const [password, setPassword] = useState('operator123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const submitCreds = async (u: string, p: string) => {
    try {
      setLoading(true);
      setError('');
      await login(u, p);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreds(username, password);
  };

  return (
    <div className="min-h-screen bg-[#0A0F1E] text-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#111827] border border-[#1E293B] rounded-xl p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-blue-600/20 border border-blue-500/40 rounded-xl flex items-center justify-center mx-auto text-blue-400">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">SafeGrid AI</h1>
          <p className="text-xs text-slate-400">
            AI-Assisted CCTV Video Analysis & Human-Reviewed Incident Platform
          </p>
        </div>

        <div className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-3 text-[11px] text-slate-300 leading-relaxed">
          <strong className="text-blue-400">Core Principle:</strong> AI identifies. Humans decide. SafeGrid records the evidence and decision.
        </div>

        {error && (
          <div className="bg-red-950/70 border border-red-800 rounded-md p-3 text-xs text-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded-md pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded-md pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 rounded-md text-xs transition-colors flex items-center justify-center gap-2"
          >
            {loading ? 'Authenticating...' : 'Sign In to SafeGrid AI'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="border-t border-[#1E293B] pt-4 space-y-2">
          <span className="text-[10px] uppercase font-bold text-slate-500 block text-center">
            Demo Role Sign-In
          </span>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => submitCreds('operator', 'operator123')}
              className="bg-[#0A0F1E] hover:bg-[#1E293B] border border-[#1E293B] p-2 rounded text-blue-400 font-medium"
            >
              Operator
            </button>
            <button
              type="button"
              onClick={() => submitCreds('reviewer', 'reviewer123')}
              className="bg-[#0A0F1E] hover:bg-[#1E293B] border border-[#1E293B] p-2 rounded text-sky-300 font-medium"
            >
              Reviewer
            </button>
            <button
              type="button"
              onClick={() => submitCreds('admin', 'admin123')}
              className="bg-[#0A0F1E] hover:bg-[#1E293B] border border-[#1E293B] p-2 rounded text-slate-200 font-medium"
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
