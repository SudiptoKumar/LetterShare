"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Mailbox,
  Menu,
  MessageCircle,
  Moon,
  Stamp,
  UserRound,
  Newspaper,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useLang } from "@/lib/i18n";
import { BrandLogo } from "./BrandLogo";
import { LanguageToggle } from "./LanguageToggle";
import { AvatarDisplay } from "./PresetAvatar";
import { FeatherIcon, SecondaryFeatherIcon } from "./FeatherIcon";
import {
  AlpanaSettingsMenuIcon,
  NakshiFeedMenuIcon,
  PaisleyMessageMenuIcon,
  PostBoxMenuIcon,
  ShaplaPeopleMenuIcon,
  ShaplaStampMenuIcon,
} from "./BengaliMenuIcons";
import { useMe } from "./screens/ui";

const NAV = [
  { href: "/mailbox", key: "nav.mailbox", Icon: Mailbox },
  { href: "/feed", key: "nav.feed", Icon: Newspaper },
  { href: "/compose", key: "nav.write", Icon: FeatherIcon },
  { href: "/people", key: "nav.people", Icon: Users },
  { href: "/messages", key: "nav.messages", Icon: MessageCircle },
  { href: "/stamps", key: "nav.stamps", Icon: Stamp },
];

const MENU_NAV = [
  { href: "/mailbox", key: "nav.mailbox", Icon: PostBoxMenuIcon },
  { href: "/feed", key: "nav.feed", Icon: NakshiFeedMenuIcon },
  { href: "/compose", key: "nav.write", Icon: SecondaryFeatherIcon },
  { href: "/people", key: "nav.people", Icon: ShaplaPeopleMenuIcon },
  { href: "/messages", key: "nav.messages", Icon: PaisleyMessageMenuIcon },
  { href: "/stamps", key: "nav.stamps", Icon: ShaplaStampMenuIcon },
  { href: "/settings", key: "nav.settings", Icon: AlpanaSettingsMenuIcon },
];

const BOTTOM_NAV = [
  { href: "/", key: "nav.home", Icon: Home },
  { href: "/feed", key: "nav.feed", Icon: Newspaper },
  { href: "/compose", key: "nav.write", Icon: FeatherIcon },
  { href: "/mailbox", key: "nav.mailbox", Icon: Mailbox },
  { href: "/profile", key: "nav.profile", Icon: UserRound },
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

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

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
                {href === "/compose" && <Icon size={32} aria-hidden="true" />}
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
            {!me?.username && (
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

        <div className="heritage-border heritage-border-header" aria-hidden="true" />
      </header>

      {menuOpen ? (
        <>
          <button
            type="button"
            className="mobile-menu-scrim"
            aria-label={t("nav.closeMenu")}
            onClick={() => setMenuOpen(false)}
          />
          <nav id="mobile-menu" className="mobile-menu" aria-label={t("nav.menu")}>
            {MENU_NAV.map(({ href, key, Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMenuOpen(false)}
                aria-current={isCurrent(pathname, href) ? "page" : undefined}
              >
                <span className="mobile-menu-icon" aria-hidden="true">
                  <Icon size={href === "/compose" ? 28 : 22} />
                </span>
                <span>{t(key)}</span>
              </Link>
            ))}
          </nav>
        </>
      ) : null}

      <main id="main" className="app-main">
        {children}
      </main>

      <footer className="app-footer">
        <div className="heritage-border heritage-border-seven" aria-hidden="true" />
        <div className="app-footer-inner">
          <Link href="/" className="footer-brand" aria-label="Letter Share">
            <img
              src="/logo-header-128h.png"
              srcSet="/logo-header-64h.png 64w,/logo-header-128h.png 128w,/logo-header-256h.png 256w"
              sizes="58px"
              alt=""
              width={58}
              height={58}
              className="footer-brand-logo"
            />
            <span className="footer-brand-text">
              <span className="footer-brand-line1">
                <span className="footer-brand-name">{t("brand.name")}</span>
                <span className="footer-brand-subtitle" lang="bn">{t("brand.subtitle")}</span>
              </span>
              <span className="footer-brand-tagline" style={{ display: "block", marginTop: 3, color: "var(--footer-ink)", fontFamily: "var(--font-serif-bn)", fontSize: 15, lineHeight: 1.55, opacity: .92 }}>{t("brand.tagline")}</span>
              <span className="footer-brand-feeling" style={{ display: "block", color: "var(--footer-ink)", fontFamily: "var(--font-galada)", fontSize: 16, lineHeight: 1.55, opacity: .82 }}>{t("brand.footerLine")}</span>
            </span>
          </Link>
          <nav aria-label={t("nav.menu")} className="footer-links footer-links-minimal">
            <Link href="/mailbox" aria-current={isCurrent(pathname, "/mailbox") ? "page" : undefined}>{t("nav.mailbox")}</Link>
            <Link href="/feed" aria-current={isCurrent(pathname, "/feed") ? "page" : undefined}>{t("nav.feed")}</Link>
            <Link href="/privacy" aria-current={isCurrent(pathname, "/privacy") ? "page" : undefined}>{t("nav.privacy")}</Link>
            <Link href="/terms" aria-current={isCurrent(pathname, "/terms") ? "page" : undefined}>{t("nav.terms")}</Link>
          </nav>
          <p className="small footer-copyright">© 2024–{new Date().getFullYear()} Letter Share</p>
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
