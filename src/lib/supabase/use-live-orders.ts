"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "./client";

export function useLiveOrders(panel: "driver" | "orders" | "admin", includeTickets = false) {
  const router = useRouter();

  useEffect(() => {
    const db = createClient();
    let active = true;
    const refresh = () => {
      if (active) router.refresh();
    };
    const channel = db.channel(`${panel}:live-orders:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, refresh);

    if (includeTickets) {
      channel.on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, refresh);
    }

    channel.subscribe((status) => {
      // Recupera cambios ocurridos antes de la conexión o durante una desconexión.
      if (status === "SUBSCRIBED") refresh();
    });

    return () => {
      active = false;
      void db.removeChannel(channel);
    };
  }, [includeTickets, panel, router]);
}
