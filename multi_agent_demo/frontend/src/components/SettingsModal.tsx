import { useState } from 'react';
import { Server, X } from 'lucide-react';
import { getApiBase, setApiBase } from '../api/adkClient';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function SettingsModal({ open, onClose, onSaved }: SettingsModalProps) {
  const [url, setUrl] = useState(getApiBase());

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setApiBase(url);
    onSaved();
    onClose();
  };

  const handleReset = () => {
    setUrl('');
    setApiBase('');
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Server className="h-4 w-4 text-indigo-400" />
            <span>Backend Connection</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300">
              API Base URL (leave empty for same-origin / Vite proxy)
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="e.g. http://127.0.0.1:8080"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              When empty, requests go through the current host (recommended for local{' '}
              <code className="font-mono">npm run dev</code> proxy or Cloud Run unified
              deployment). Note: external cross-origin servers require CORS enabled.
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Use Default Proxy
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Save & Reconnect
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
