import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function StoresBackLink() {
  return (
    <Link href="/" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-stone-200 bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-emerald-50 hover:text-emerald-900">
      <ArrowLeft size={15} aria-hidden /> Tiendas
    </Link>
  );
}
