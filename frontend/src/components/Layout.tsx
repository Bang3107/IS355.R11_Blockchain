import { NavLink, Outlet } from "react-router";

import { CHAIN } from "../config";
import ThemeToggle from "./ThemeToggle";
import WalletButton from "./WalletButton";

const NAV_ITEMS = [
  { to: "/", label: "Trang chủ", end: true },
  { to: "/issuer", label: "Issuer Portal" },
  { to: "/portfolio", label: "User Portfolio" },
  { to: "/verify", label: "Verifier Tool" },
  { to: "/admin", label: "Quản trị" },
];

export default function Layout() {
  return (
    <div className="app">
      <header className="app-header">
        <NavLink to="/" className="brand">
          VeriCred
        </NavLink>
        <nav className="nav">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <span className="chain-pill" title={`chainId ${CHAIN.chainId}`}>
          {CHAIN.name}
        </span>
        <WalletButton />
        <ThemeToggle />
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer">IS355.R11 · Công nghệ Blockchain · UIT — Đồ án VeriCred</footer>
    </div>
  );
}
