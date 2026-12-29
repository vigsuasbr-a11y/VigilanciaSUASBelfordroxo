"use client";

import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type RefObject,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

import { Breadcrumbs } from "@/monitoramento/components/layout/breadcrumbs";
import { WelcomeToast } from "@/monitoramento/components/auth/welcome-toast";
import { AppIcon, type AppIconName } from "@/monitoramento/components/ui/app-icon";
import { cn } from "@/monitoramento/lib/utils/cn";

export type AdminNavSection = {
  items: Array<{
    href: Route;
    icon: AppIconName;
    label: string;
  }>;
  label: string;
};

type AdminShellClientProps = {
  appName: string;
  appVersion: string;
  children: ReactNode;
  environmentLabel: string | null;
  sections: AdminNavSection[];
  signOutAction: () => Promise<void>;
  user: {
    avatarUrl: string | null;
    displayName: string;
    email: string | null;
    roles: string[];
  };
};

const SIDEBAR_STORAGE_KEY = "smas-sidebar-collapsed";

export function AdminShellClient({
  appName,
  appVersion,
  children,
  environmentLabel,
  sections,
  signOutAction,
  user,
}: AdminShellClientProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDialogElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true");
    } catch {
      // Armazenamento bloqueado: mantém o menu aberto.
    }
  }, []);

  // Fecha o menu do celular sempre que a rota muda.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const dialog = mobileMenuRef.current;

    if (!mobileOpen || !dialog) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const handleResize = () => {
      if (desktop.matches) setMobileOpen(false);
    };

    dialog.showModal();
    document.body.style.overflow = "hidden";
    desktop.addEventListener("change", handleResize);

    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener("change", handleResize);
      dialog.close();
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!userMenuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);

    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Sem armazenamento, a escolha vale só para esta visita.
    }
  }

  return (
    <div
      className="min-h-dvh overflow-x-hidden bg-[radial-gradient(circle_at_18%_0%,rgba(22,123,231,0.10),transparent_34rem),radial-gradient(circle_at_100%_100%,rgba(7,148,85,0.06),transparent_28rem),linear-gradient(135deg,#fbfdff_0%,#f7faff_45%,#edf4fb_100%)] lg:grid"
      style={{
        gridTemplateColumns: collapsed
          ? "72px minmax(0,1fr)"
          : "clamp(236px,18vw,264px) minmax(0,1fr)",
      }}
    >
      <aside className="sticky top-0 hidden h-dvh min-h-0 overflow-hidden border-r border-blue-900/20 bg-[radial-gradient(circle_at_30%_4%,rgba(77,156,241,0.34),transparent_18rem),linear-gradient(180deg,#075ba5_0%,#003d7a_52%,#062a56_100%)] text-white shadow-[18px_0_46px_rgba(0,41,82,0.15)] lg:flex lg:flex-col">
        <SidebarContent
          appVersion={appVersion}
          collapsed={collapsed}
          environmentLabel={environmentLabel}
          onToggle={toggleCollapsed}
          pathname={pathname}
          sections={sections}
        />
      </aside>

      {mobileOpen ? (
        <dialog
          aria-label="Menu principal"
          className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(88vw,320px)] max-w-none overflow-hidden border-0 bg-[linear-gradient(180deg,#075ba5_0%,#003d7a_52%,#062a56_100%)] p-0 text-white backdrop:bg-slate-950/50 lg:hidden"
          onCancel={(event) => {
            event.preventDefault();
            setMobileOpen(false);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) setMobileOpen(false);
          }}
          ref={mobileMenuRef}
        >
          <div className="flex h-full flex-col">
            <SidebarContent
              appVersion={appVersion}
              collapsed={false}
              environmentLabel={environmentLabel}
              mobile
              onNavigate={() => setMobileOpen(false)}
              onToggle={() => setMobileOpen(false)}
              pathname={pathname}
              sections={sections}
            />
          </div>
        </dialog>
      ) : null}

      <div className="monitoramento-shell-main min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-30 flex min-h-16 min-w-0 items-center justify-between gap-3 border-b border-blue-100/70 bg-white/84 px-3 shadow-[0_10px_28px_rgba(15,23,42,0.065)] backdrop-blur-xl sm:px-4 lg:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label="Abrir menu"
              className="icon-surface inline-flex h-10 w-10 items-center justify-center rounded-[12px] text-blue-800 transition hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-primary lg:hidden"
              onClick={() => setMobileOpen(true)}
              type="button"
            >
              <AppIcon name="menu" size="sm" />
            </button>
            <div className="min-w-0">
              <Breadcrumbs />
              {environmentLabel ? (
                <p className="mt-1 text-xs font-semibold uppercase text-amber-700">
                  {environmentLabel}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
            <UserMenu
              open={userMenuOpen}
              setOpen={setUserMenuOpen}
              signOutAction={signOutAction}
              user={user}
              userMenuRef={userMenuRef}
            />
          </div>
        </header>

        <main className="mx-auto min-w-0 w-full max-w-[var(--app-content-max)] px-3 py-4 sm:px-4 sm:py-5 lg:px-5 lg:py-6 xl:px-7">
          {children}
        </main>
        <span className="sr-only">{appName}</span>
      </div>
      <WelcomeToast
        name={user.displayName}
        profile={user.roles.join(", ") || "Usuário"}
      />
    </div>
  );
}

function SidebarContent({
  appVersion,
  collapsed,
  environmentLabel,
  mobile = false,
  onNavigate,
  onToggle,
  pathname,
  sections,
}: {
  appVersion: string;
  collapsed: boolean;
  environmentLabel: string | null;
  mobile?: boolean;
  onNavigate?: () => void;
  onToggle: () => void;
  pathname: string;
  sections: AdminNavSection[];
}) {
  const toggleLabel = mobile
    ? "Fechar menu"
    : collapsed
      ? "Expandir menu"
      : "Recolher menu";

  return (
    <>
      <div
        className={cn(
          "flex min-h-16 items-center gap-3 border-b border-white/10 px-4",
          collapsed && "justify-center px-0",
        )}
      >
        {!collapsed ? (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white text-blue-700">
              <AppIcon name="monitoring" size="md" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold leading-tight">
                Monitoramento
              </p>
              <p className="truncate text-xs font-medium text-white/75">
                Socioassistencial
              </p>
            </div>
          </>
        ) : null}
        <button
          aria-expanded={mobile ? undefined : !collapsed}
          aria-label={toggleLabel}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-white/80 hover:bg-white/12 hover:text-white focus:outline-none focus:ring-2 focus:ring-white/60"
          onClick={onToggle}
          title={toggleLabel}
          type="button"
        >
          <AppIcon
            name={mobile ? "cancel" : collapsed ? "expand" : "collapse"}
            size="sm"
          />
        </button>
      </div>

      <nav
        aria-label="Navegação principal"
        className={cn(
          "monitoramento-sidebar-scroll min-h-0 flex-1 overflow-y-auto px-3 py-4",
          collapsed && "px-2",
        )}
      >
        {sections.map((section, index) => (
          <section
            aria-label={section.label}
            className={cn(
              index > 0 && "mt-4",
              collapsed && index > 0 && "mt-2 border-t border-white/15 pt-2",
            )}
            key={section.label}
          >
            {!collapsed ? (
              <h2 className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-white/65">
                {section.label}
              </h2>
            ) : null}
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.href}>
                  <SidebarLink
                    collapsed={collapsed}
                    item={item}
                    onNavigate={onNavigate}
                    pathname={pathname}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>

      {!collapsed ? (
        <p className="border-t border-white/10 px-6 py-3 text-xs text-white/60">
          v{appVersion}
          {environmentLabel ? ` • ${environmentLabel}` : ""}
        </p>
      ) : null}
    </>
  );
}

function SidebarLink({
  collapsed,
  item,
  onNavigate,
  pathname,
}: {
  collapsed: boolean;
  item: AdminNavSection["items"][number];
  onNavigate?: () => void;
  pathname: string;
}) {
  const active = isActivePath(pathname, item.href);

  return (
    <Link
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cn(
        "relative flex min-h-11 items-center gap-3 rounded-[12px] px-3 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-300",
        active
          ? "bg-white font-semibold text-blue-900"
          : "text-white/85 hover:bg-white/10 hover:text-white",
        collapsed && "justify-center px-0",
      )}
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
    >
      {active ? (
        <span
          aria-hidden="true"
          className="absolute left-0 h-6 w-1 rounded-r-full bg-amber-400"
        />
      ) : null}
      <AppIcon name={item.icon} size="md" />
      {!collapsed ? <span className="truncate">{item.label}</span> : null}
    </Link>
  );
}

function UserMenu({
  open,
  setOpen,
  signOutAction,
  user,
  userMenuRef,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
  signOutAction: () => Promise<void>;
  user: AdminShellClientProps["user"];
  userMenuRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="relative min-w-0" ref={userMenuRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex min-h-11 min-w-0 items-center gap-3 rounded-[14px] border border-blue-100 bg-white/92 px-2 py-1.5 text-left shadow-[0_10px_24px_rgba(15,23,42,0.055)] transition duration-200 hover:-translate-y-0.5 hover:bg-blue-50/82 hover:shadow-[0_16px_30px_rgba(15,23,42,0.08)] focus:outline-none focus:ring-2 focus:ring-primary"
        onClick={() => setOpen(!open)}
        type="button"
      >
        <Avatar name={user.displayName} src={user.avatarUrl} />
        <span className="hidden min-w-0 sm:block">
          <span className="block max-w-44 truncate text-sm font-semibold text-blue-950">
            {user.displayName}
          </span>
          <span className="block max-w-44 truncate text-xs font-medium text-muted-foreground">
            {user.roles.join(", ") || "Usuário"}
          </span>
        </span>
        <AppIcon
          className="hidden text-muted-foreground sm:block"
          name="open"
          size="xs"
        />
      </button>

      {open ? (
        <div
          className="page-transition absolute right-0 z-[9999] mt-2 w-64 overflow-hidden rounded-[16px] border border-[rgba(15,23,42,0.08)] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.12)]"
          role="menu"
        >
          <div className="border-b border-blue-100 bg-blue-50 p-3">
            <p className="truncate text-sm font-semibold text-blue-950">
              {user.displayName}
            </p>
            {user.email ? (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            ) : null}
          </div>
          <div className="p-2">
            <form
              action={signOutAction}
            >
              <button
                className="flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3.5 py-2 text-sm font-medium text-red-700 transition duration-200 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500"
                role="menuitem"
                type="submit"
              >
                <AppIcon name="logout" size="sm" />
                Encerrar sessão
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Avatar({ name, src }: { name: string; src: string | null }) {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4d9cf1,#075ba5)] text-xs font-semibold text-white shadow-[0_10px_22px_rgba(0,82,163,0.22)]">
      {src ? (
        <Image
          alt={`Foto de ${name}`}
          className="h-full w-full rounded-full object-cover"
          height={36}
          src={src}
          width={36}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return letters || "US";
}

function isActivePath(pathname: string, href: string) {
  if (href === "/monitoramento/inicio") {
    return pathname === "/" || pathname === "/monitoramento/inicio";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

