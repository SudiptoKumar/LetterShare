"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Ellipsis,
  Mailbox,
  Menu,
  MessageCircle,
  Moon,
  Newspaper,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useLang } from "@/lib/i18n";
import { AlpanaDivider } from "./AlpanaDivider";
import { BrandLogo } from "./BrandLogo";
import { LanguageToggle } from "./LanguageToggle";
import { AvatarDisplay } from "./PresetAvatar";
import { FeatherIcon } from "./FeatherIcon";
import { useMe } from "./screens/ui";

const NAV = [
  { href: "/mailbox", key: "nav.mailbox", Icon: Mailbox },
  { href: "/feed", key: "nav.feed", Icon: Newspaper },
  { href: "/compose", key: "nav.write", Icon: FeatherIcon },
  { href: "/people", key: "nav.people", Icon: Users },
  { href: "/messages", key: "nav.messages", Icon: MessageCircle },
  { href: "/stamps", key: "nav.stamps", Icon: Mailbox },
];

const BOTTOM_NAV = [
  { href: "/", key: "nav.home", Icon: Mailbox },
  { href: "/feed", key: "nav.feed", Icon: Newspaper },
  { href: "/compose", key: "nav.write", Icon: FeatherIcon },
  { href: "/mailbox", key: "nav.mailbox", Icon: Mailbox },
  { href: "/profile", key: "nav.profile", Icon: Users },
];

function isCurrent(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { me } = useMe();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("lettershare-theme");
      if (saved === "dark") {
        document.documentElement.dataset.theme = "dark";
        setDark(true);
      }
    } catch {
      // Light theme default stands.
    }
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  function toggleTheme() {
    setDark((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.dataset.theme = "dark";
      } else {
        delete document.documentElement.dataset.theme;
      }
      try {
        window.localStorage.setItem("lettershare-theme", next ? "dark" : "light");
      } catch {
        // Non-fatal.
      }
      return next;
    });
  }

  return (
    <>
      <a className="skip-link" href="#main">
        {t("nav.skipToContent")}
      </a>

      <header className="app-header">
        <div className="app-header-inner">
          <Link
            href="/"
            aria-label="Letter Share"
            style={{ color: "inherit", display: "inline-flex", minHeight: 44, alignItems: "center" }}
          >
            <BrandLogo size={42} />
          </Link>

          <nav className="app-nav" aria-label={t("nav.menu")}>
            {NAV.map(({ href, key, Icon }) => (
              <Link
                key={href}
                href={href}
                className={href === "/compose" ? "nav-write-link" : undefined}
                aria-current={isCurrent(pathname, href) ? "page" : undefined}
              >
                {href === "/compose" && <Icon size={18} aria-hidden="true" />}
                {t(key)}
              </Link>
            ))}
          </nav>

          <div className="app-header-actions">
            <LanguageToggle />
            <button
              type="button"
              className="icon-btn theme-toggle"
              onClick={toggleTheme}
              aria-label={dark ? t("nav.themeLight") : t("nav.themeDark")}
              aria-pressed={dark}
            >
              {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
            </button>
            {me?.username ? (
              <Link href="/profile" className="header-profile" aria-label={`${me.displayName || me.username} @${me.username}`}
                style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, color: "inherit", textDecoration: "none", fontWeight: 700 }}>
                <AvatarDisplay avatarUrl={me.avatarUrl} avatarId={me.avatarId} name={me.displayName || me.username} size={34} />
                <span className="header-profile-name">{me.displayName || `@${me.username}`}</span>
              </Link>
            ) : (
              <Link href="/signin" className="btn btn-ghost btn-sm header-signin">
                {t("nav.signin")}
              </Link>
            )}
            <Link href="/mailbox" className="btn btn-primary btn-sm header-mailbox">
              {t("nav.myMailbox")}
            </Link>
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
            >
              {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav id="mobile-menu" className="mobile-menu" aria-label={t("nav.menu")}>
            {[...NAV, { href: "/settings", key: "nav.settings", Icon: Ellipsis }].map(
              ({ href, key, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={isCurrent(pathname, href) ? "page" : undefined}
                >
                  <Icon size={20} aria-hidden="true" />
                  {t(key)}
                </Link>
              ),
            )}
          </nav>
        ) : null}

        <AlpanaDivider />
      </header>

      <main id="main" className="app-main">
        {children}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <div
            className="row"
            style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 24 }}
          >
            <div className="stack stack-3">
              <span style={{ color: "var(--footer-ink)" }}>
                <BrandLogo size={44} mono />
              </span>
              <p className="footer-line" lang="bn">
                দূরত্ব থাকুক, অনুভূতি নয়।
              </p>
              <p className="small" style={{ opacity: 0.85 }}>
                {t("brand.tagline")} · {t("footer.madeIn")}
              </p>
            </div>
            <nav
              aria-label={t("nav.menu")}
              className="row"
              style={{ gap: 4, maxWidth: 520 }}
            >
              <Link href="/mailbox">{t("nav.mailbox")}</Link>
              <Link href="/feed">{t("nav.feed")}</Link>
              <Link href="/compose">{t("nav.write")}</Link>
              <Link href="/people">{t("nav.people")}</Link>
              <Link href="/messages">{t("nav.messages")}</Link>
              <Link href="/stamps">{t("nav.stamps")}</Link>
              <Link href="/settings">{t("nav.settings")}</Link>
              <Link href="/privacy">{t("nav.privacy")}</Link>
              <Link href="/terms">{t("nav.terms")}</Link>
            </nav>
          </div>
          <p className="small" style={{ opacity: 0.75 }}>
            © 2024–{new Date().getFullYear()} Letter Share · {t("footer.line")}
          </p>
        </div>
      </footer>

      <nav className="bottom-nav" aria-label={t("nav.menu")}>
        {BOTTOM_NAV.map(({ href, key, Icon }) => (
          <Link
            key={href}
            href={href}
            className={href === "/compose" ? "nav-write" : undefined}
            aria-current={isCurrent(pathname, href) ? "page" : undefined}
          >
            {href === "/profile" && me?.username
              ? <AvatarDisplay avatarUrl={me.avatarUrl} avatarId={me.avatarId} name={me.displayName || me.username} size={26} />
              : <Icon size={22} aria-hidden="true" />}
            <span>{t(key)}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

export default AppShell;
