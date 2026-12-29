"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { AppIcon } from "@/monitoramento/components/ui/app-icon";

type DrawerProps = {
  children: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  title: ReactNode;
};

/** Painel lateral sobre <dialog>: foco preso, Esc e fundo inerte nativos. */
export function Drawer({ children, description, onClose, title }: DrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const overflow = document.body.style.overflow;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = overflow;
      dialog?.close();
    };
  }, []);

  return (
    <dialog
      aria-labelledby={titleId}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-[480px] border-l border-blue-100 bg-white p-0 text-slate-900 shadow-[var(--shadow-elevated)] backdrop:bg-slate-900/45"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Só o clique no fundo tem o próprio <dialog> como alvo.
        if (event.target === event.currentTarget) onClose();
      }}
      ref={ref}
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-blue-100 bg-blue-50/50 px-5 py-4">
          <div className="min-w-0">
            <h2
              className="text-lg font-semibold leading-snug text-blue-950"
              id={titleId}
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 break-words text-sm text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          <button
            aria-label="Fechar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-slate-500 hover:bg-blue-100/60 hover:text-blue-900 focus:outline-none focus:ring-2 focus:ring-primary"
            onClick={onClose}
            type="button"
          >
            <AppIcon name="cancel" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  );
}

/** Mensagem dentro do painel: um toast ficaria escondido atrás do <dialog>. */
export function FormMessage({
  ok = false,
  children,
}: {
  ok?: boolean;
  children: ReactNode;
}) {
  return (
    <p
      className={`flex items-start gap-2 rounded-[12px] border px-3 py-2.5 text-sm ${
        ok
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
      role={ok ? "status" : "alert"}
    >
      <AppIcon className="mt-0.5" name={ok ? "success" : "alert"} size="sm" />
      {children}
    </p>
  );
}

