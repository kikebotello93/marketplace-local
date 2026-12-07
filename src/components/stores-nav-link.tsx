"use client";

import { Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function StoresNavLink() {
  const active = usePathname() === "/";

  return (
    <Link href="/" aria-current={active ? "page" : undefined}
      className={active ? "bg-emerald-100" : undefined}>
      <Store size={17} aria-hidden /> Tiendas
    </Link>
  );
}
