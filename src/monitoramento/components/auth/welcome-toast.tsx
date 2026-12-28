"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

const storageKey = "monitoramento:welcome-shown";
const visibleDuration = 5000;

export function WelcomeToast({
  name,
  profile,
}: {
  name: string;
  profile: string;
}) {
  const [phase, setPhase] = useState<"hidden" | "visible" | "leaving">("hidden");
  const [greeting, setGreeting] = useState("");
  const expiry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exit = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (expiry.current) clearTimeout(expiry.current);
    if (exit.current) clearTimeout(exit.current);
    setPhase("leaving");
    exit.current = setTimeout(() => setPhase("hidden"), 250);
  }, []);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(storageKey)) return;
    } catch {
      // A mensagem de boas-vindas não pode impedir o acesso ao sistema.
    }

    const entry = setTimeout(() => {
      try {
        if (window.sessionStorage.getItem(storageKey)) return;
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // Continua exibindo a mensagem mesmo sem armazenamento local.
      }

      const hour = Number(
        new Intl.DateTimeFormat("pt-BR", {
          timeZone: "America/Sao_Paulo",
          hour: "2-digit",
          hourCycle: "h23",
        }).format(new Date()),
      );
      setGreeting(hour >= 5 && hour < 12 ? "BOM DIA" : hour >= 12 && hour < 18 ? "BOA TARDE" : "BOA NOITE");
      setPhase("visible");
      expiry.current = setTimeout(dismiss, visibleDuration);
    }, 450);

    return () => {
      clearTimeout(entry);
      if (expiry.current) clearTimeout(expiry.current);
      if (exit.current) clearTimeout(exit.current);
    };
  }, [dismiss]);

  if (phase === "hidden") return null;
  const firstName = name.trim().split(/\s+/)[0] || "Bem-vindo";

  return (
    <div className={`monitoramento-welcome-toast monitoramento-welcome-toast--${phase}`} role="status" aria-live="polite" aria-atomic="true">
      <span className="monitoramento-welcome-toast__crest" aria-hidden="true">
        <Image src="/assets/belford-roxo-brasao-clean.png" alt="" width={38} height={38} />
      </span>
      <span className="monitoramento-welcome-toast__copy">
        <span className="monitoramento-welcome-toast__greeting">{greeting}</span>
        <strong title={firstName}>{firstName}</strong>
        <span className="monitoramento-welcome-toast__profile" title={`${profile} · Sistema de Monitoramento Socioassistencial`}>
          {profile} · Sistema de Monitoramento
        </span>
      </span>
      <button type="button" className="monitoramento-welcome-toast__close" aria-label="Fechar mensagem de boas-vindas" onClick={dismiss}>
        <X size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
