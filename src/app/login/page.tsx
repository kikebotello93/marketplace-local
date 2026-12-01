import { Suspense } from "react";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/account";
import { createClient } from "@/lib/supabase/server";
import LoginForm from "./form";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export default function Page(props: Props) {
  return (
    <Suspense fallback={<p className="panel">Cargando cuenta…</p>}>
      <Login {...props} />
    </Suspense>
  );
}
async function Login({ searchParams }: Props) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const db = await createClient();
  if ((await db.auth.getUser()).data.user) redirect(next);
  return <LoginForm next={next} confirmed={params.confirm === "1"} />;
}
