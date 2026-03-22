"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAtomValue, useSetAtom } from "jotai";
import { userState, tokenState, accountState } from "@/state/atoms";
import styles from "./Navbar.module.scss";

const NAV_ITEMS = [
  { href: "/account", label: "Account" },
  { href: "/users", label: "Users" },
  { href: "/requests", label: "Requests" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAtomValue(userState);
  const setUser = useSetAtom(userState);
  const setToken = useSetAtom(tokenState);
  const setAccount = useSetAtom(accountState);

  function handleLogout() {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setAccount(null);
    router.push("/login");
  }

  return (
    <nav className={styles.navbar}>
      <span className={styles.brand}>Apollo1</span>

      <div className={styles.links}>
        {NAV_ITEMS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`${styles.link} ${pathname === href ? styles.active : ""}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className={styles.right}>
        {user && <span className={styles.username}>{user.name}</span>}
        <button className={styles.logoutBtn} onClick={handleLogout}>
          Logout
        </button>
      </div>
    </nav>
  );
}
