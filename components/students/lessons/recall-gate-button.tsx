"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { FiArrowRight, FiBookOpen, FiRefreshCw, FiX } from "react-icons/fi";

type RecallGateButtonProps = {
  href: string;
  blocked: boolean;
  backlogDays: number;
  className: string;
  children: ReactNode;
};

export default function RecallGateButton({
  href,
  blocked,
  backlogDays,
  className,
  children,
}: RecallGateButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = triggerRef.current;
    if (!isOpen || !dialog || dialog.open) return;
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      trigger?.focus();
    };
  }, [isOpen]);

  if (!blocked) {
    return <Link href={href} className={className}>{children}</Link>;
  }

  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setIsOpen(true)} aria-haspopup="dialog" className={className}>
        {children}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="recall-gate-title"
        aria-describedby="recall-gate-description"
        onCancel={(event) => { event.preventDefault(); setIsOpen(false); }}
        onClick={(event) => { if (event.target === dialogRef.current) setIsOpen(false); }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-foreground/45 backdrop:backdrop-blur-sm"
      >
        <div className="relative p-5 sm:p-7">
          <button ref={closeRef} type="button" onClick={() => setIsOpen(false)} aria-label="Close dialog" className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-background text-muted transition hover:bg-sage hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <FiX aria-hidden="true" />
          </button>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-orange text-primary">
            <FiRefreshCw className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-primary">A quick review first</p>
          <h2 id="recall-gate-title" className="mt-1.5 pr-8 text-xl font-bold tracking-tight text-foreground sm:text-2xl">Finish active recall to continue</h2>
          <p id="recall-gate-description" className="mt-2 text-sm leading-6 text-muted">
            Reviews are due on {backlogDays} different days. Finish the oldest active recall session first. You can continue your lesson once fewer than two review days remain.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
            <Link href="/dashboard/active-recall" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <FiBookOpen aria-hidden="true" />Go to active recall<FiArrowRight aria-hidden="true" />
            </Link>
            <button type="button" onClick={() => setIsOpen(false)} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-muted transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Maybe later
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
