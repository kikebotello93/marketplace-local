export const pesos = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency", currency: "COP", maximumFractionDigits: 0,
  }).format(value);

export type Product = {
  id: string;
  name: string;
  description: string;
  category: string | null;
  price_cop: number;
  stock_qty: number;
  imageUrl: string | null;
};
