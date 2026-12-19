'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Bot, Check, Code, Copy, Info, Lock, Sparkles, Terminal } from 'lucide-react';
import {
  buildDeveloperAiPrompt,
  buildDeveloperCodeSnippet,
  type DeveloperAssistantField,
} from './form-developer-prompt';

export type { DeveloperAssistantField };

interface FormDeveloperAssistantCardProps {
  apiBase: string;
  effectiveId: string;
  formTitle: string;
  fields: DeveloperAssistantField[];
  allowAutoSchema?: boolean;
  linkedProject?: {
    slug?: string;
    name?: string;
    masterPixelId?: string | null;
    googleConversionId?: string | null;
  } | null;
  pixelEventName?: string;
  onCopy: (text: string, label: string) => void;
}

export default function FormDeveloperAssistantCard({
  apiBase,
  effectiveId,
  formTitle,
  fields,
  allowAutoSchema = false,
  linkedProject = null,
  pixelEventName = 'Lead',
  onCopy,
}: FormDeveloperAssistantCardProps) {
  const [promptMode, setPromptMode] = useState<'integrate' | 'terminal'>('integrate');
  const [docAction, setDocAction] = useState<'submit' | 'schema' | 'submissions'>('submit');
  const [docLang, setDocLang] = useState<'curl' | 'javascript' | 'python'>('curl');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const aiPromptText = useMemo(
    () =>
      buildDeveloperAiPrompt({
        mode: promptMode,
        apiBase,
        effectiveId,
        formTitle,
        fields,
        linkedProject,
        pixelEventName,
      }),
    [apiBase, effectiveId, formTitle, promptMode, fields, linkedProject, pixelEventName]
  );

  const activeSnippet = useMemo(
    () =>
      buildDeveloperCodeSnippet({
        action: docAction,
        lang: docLang,
        apiBase,
        effectiveId,
        fields,
      }),
    [apiBase, docAction, docLang, effectiveId, fields]
  );

  const handleCopyPrompt = () => {
    onCopy(aiPromptText, 'AI Integration Prompt');
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* 1. One-Click AI Integration Prompt Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-4">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 rounded-xl border border-violet-200/70 dark:border-violet-800/60">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Copy AI Integration Prompt
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                  <Lock className="w-3 h-3" />
                  Zero-Secret Env Placeholders
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                    allowAutoSchema
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  {allowAutoSchema ? 'Auto-Schema ON' : 'Schema Locked (Secure)'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Give this prompt to Cursor, Claude Code, Codex, or Antigravity so it wires your form fields, validation, and schema seeding automatically without leaking API keys.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyPrompt}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-xl transition-all shadow-sm shrink-0 cursor-pointer"
          >
            {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{copiedPrompt ? 'Copied AI Prompt!' : 'Copy AI Prompt'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setPromptMode('integrate')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              promptMode === 'integrate'
                ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            <span>Wire Existing Form (Site)</span>
          </button>
          <button
            type="button"
            onClick={() => setPromptMode('terminal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
              promptMode === 'terminal'
                ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Create &amp; Seed via AI Terminal</span>
          </button>
        </div>

        <div className="relative bg-zinc-950 rounded-xl p-4 border border-zinc-800 text-[11px] font-mono text-zinc-200 overflow-x-auto max-h-72 overflow-y-auto">
          <pre className="leading-relaxed whitespace-pre-wrap">{aiPromptText}</pre>
        </div>

        <p className="text-[11px] text-zinc-500 flex items-center justify-between flex-wrap gap-2">
          <span>
            Need a terminal API key (<code className="font-mono">td_live_...</code>) with <code className="font-mono">forms:write</code> &amp; <code className="font-mono">forms:schema</code> scopes?
          </span>
          <Link
            href="/traffic-director/integrations"
            className="font-semibold text-violet-600 dark:text-violet-400 hover:underline"
          >
            Manage Scoped Keys in Integrations Hub →
          </Link>
        </p>
      </div>

      {/* 2. Expanded Developer REST API Docs */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Developer REST API Docs</h3>
              <Link
                href="/docs/meta-ads"
                target="_blank"
                rel="noopener noreferrer"
                title="Open Meta Ads & CAPI Integration Guide"
                aria-label="Open Meta Ads & CAPI Integration Guide"
                className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-primary-600 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
              >
                <Info className="w-3 h-3" />
              </Link>
            </div>
            <p className="text-xs text-zinc-500">
              Submit leads from any app, seed fields safely via <code className="font-mono">X-API-Key</code>, or pull captured submissions.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">
              {(
                [
                  { id: 'submit', label: 'Submit Lead (POST)' },
                  { id: 'schema', label: 'Seed Schema (PUT)' },
                  { id: 'submissions', label: 'Fetch Leads (GET)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDocAction(item.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    docAction === item.id
                      ? 'bg-white dark:bg-zinc-900 text-violet-600 shadow-xs font-bold'
                      : 'text-zinc-500'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">
              {(['curl', 'javascript', 'python'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setDocLang(lang)}
                  className={`px-3 py-1 text-xs font-medium rounded-md uppercase transition-all cursor-pointer ${
                    docLang === lang
                      ? 'bg-white dark:bg-zinc-900 text-violet-600 shadow-xs font-bold'
                      : 'text-zinc-500'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="relative bg-zinc-950 rounded-xl p-4 border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => onCopy(activeSnippet, 'API Code Snippet')}
            className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-sans font-semibold cursor-pointer"
          >
            <Copy className="w-3 h-3" />
            <span>Copy</span>
          </button>
          <pre className="leading-relaxed pr-16">{activeSnippet}</pre>
        </div>
      </div>
    </div>
  );
}
