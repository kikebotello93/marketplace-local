import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function createClient() {
  const jar = await cookies();
  const { url, key } = supabaseConfig();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(changes) {
        // Los Server Components solo leen cookies. El proxy refresca la sesión.
        try {
          for (const { name, value, options } of changes) jar.set(name, value, options);
        } catch {
          // En una renderización de solo lectura, el proxy ya gestionó la renovación.
        }
      },
    },
  });
}
