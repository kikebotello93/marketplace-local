import {
  Check, Circle, CircleX, Clock3, Package, Truck,
  type LucideIcon,
} from "lucide-react";

const statuses: Record<string, { tone: string; label: string; Icon: LucideIcon }> = {
  pendiente: { tone: "amber", label: "Pendiente", Icon: Clock3 },
  preparando: { tone: "blue", label: "Preparando", Icon: Package },
  en_camino: { tone: "blue", label: "En camino", Icon: Truck },
  entregado: { tone: "green", label: "Entregado", Icon: Check },
  pagado: { tone: "green", label: "Pagado", Icon: Check },
  confirmado: { tone: "green", label: "Confirmado", Icon: Check },
  cancelado: { tone: "red", label: "Cancelado", Icon: CircleX },
  reembolso_pendiente: { tone: "amber", label: "Reembolso pendiente", Icon: Clock3 },
  reembolsado: { tone: "green", label: "Reembolsado", Icon: Check },
  abierto: { tone: "amber", label: "Abierto", Icon: Clock3 },
  en_revision: { tone: "blue", label: "En revisión", Icon: Clock3 },
  resuelto: { tone: "green", label: "Resuelto", Icon: Check },
};

export function StatusBadge({ status }: { status: string }) {
  const { tone, label, Icon } = statuses[status] ?? {
    tone: "neutral",
    label: status.replaceAll("_", " "),
    Icon: Circle,
  };
  return (
    <span className={`status-badge status-${tone}`}>
      <Icon size={14} aria-hidden />
      {label}
    </span>
  );
}
