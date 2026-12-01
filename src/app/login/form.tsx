"use client";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm({
  next,
  confirmed,
}: {
  next: string;
  confirmed: boolean;
}) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    confirmed
      ? "Inicia sesión para continuar. Si el enlace venció, solicita otra confirmación."
      : "",
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    setBusy(true);
    setMessage("");
    try {
      const db = createClient();
      if (register) {
        const { data: auth, error } = await db.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: String(data.get("name")).trim() },
            emailRedirectTo:
              location.origin +
              "/auth/callback?next=" +
              encodeURIComponent(next),
          },
        });
        if (error) throw error;
        if (!auth.session) {
          setRegister(false);
          setMessage(
            "Revisa tu correo y confirma tu cuenta. Después podrás iniciar sesión.",
          );
          return;
        }
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      window.location.assign(next);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "No se pudo completar el acceso.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="panel">
      <h1>{register ? "Crear cuenta" : "Iniciar sesión"}</h1>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {register && (
            <label>
              Nombre completo
              <input name="name" required autoComplete="name" maxLength={120} />
            </label>
          )}
          <label>
            Correo electrónico
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Contraseña
            <input
              name="password"
              type="password"
              required
              minLength={register ? 6 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          <button className="primary">
            {busy ? "Espera…" : register ? "Registrarme" : "Entrar"}
          </button>
        </fieldset>
      </form>
      <button
        disabled={busy}
        className="text-link"
        onClick={() => {
          setRegister(!register);
          setMessage("");
        }}
      >
        {register ? "Ya tengo cuenta" : "Crear una cuenta nueva"}
      </button>
      <p role="status">{message}</p>
    </main>
  );
}
