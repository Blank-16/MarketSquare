"use client";

import { useState } from "react";
import { Check, Clipboard, Download, TriangleAlert } from "lucide-react";
import { recoveryCodeDocument } from "@/lib/mfa";

interface RecoveryCodesPanelProps {
  codes: string[];
  onContinue: () => void;
}

export function RecoveryCodesPanel({ codes, onContinue }: RecoveryCodesPanelProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const content = recoveryCodeDocument(codes);

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(content);
      setCopyFailed(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setCopyFailed(true);
    }
  }

  function downloadCodes() {
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "marketsquare-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-amber-950">
        <TriangleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={20} />
        <p className="text-sm leading-6">
          <strong>Save these now.</strong> Each recovery code works once, and MarketSquare cannot show them
          again.
        </p>
      </div>
      <p className="mt-6 text-xs font-semibold tracking-tight tracking-[0.14em] text-brand-700 uppercase">
        Recovery kit
      </p>
      <h2 className="display-title mt-2 text-4xl">Keep a secure way back in.</h2>
      <div aria-label="Recovery codes" className="mt-6 grid gap-2 rounded-xl bg-board p-5 sm:grid-cols-2">
        {codes.map((code) => (
          <code
            key={code}
            className="rounded-xl bg-white/10 px-3 py-2 text-center font-semibold tracking-wider text-white"
          >
            {code}
          </code>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void copyCodes()}
          className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold tracking-tight"
        >
          {copied ? <Check aria-hidden="true" size={16} /> : <Clipboard aria-hidden="true" size={16} />}
          {copied ? "Codes copied" : "Copy all"}
        </button>
        <button
          type="button"
          onClick={downloadCodes}
          className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold tracking-tight"
        >
          <Download aria-hidden="true" size={16} /> Download text file
        </button>
      </div>
      {copyFailed && (
        <p role="alert" className="mt-3 text-xs font-semibold text-danger-500">
          Copy was blocked by the browser. Download the text file or save the codes manually.
        </p>
      )}
      <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-line p-4 text-sm font-semibold">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-brand-600"
        />
        I saved these codes somewhere private and understand they will not be displayed again.
      </label>
      <button
        type="button"
        disabled={!confirmed}
        onClick={onContinue}
        className="mt-5 h-12 rounded-full bg-primary px-6 font-semibold tracking-tight text-on-primary hover:bg-primary-hover disabled:opacity-50"
      >
        Continue to privileged controls
      </button>
    </div>
  );
}
