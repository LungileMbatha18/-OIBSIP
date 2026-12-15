import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const KEY = 'pizza_cart';

/**
 * The cart only stores ids and quantities (plus names for display).
 * Prices are always recomputed by the server in /orders/quote and /orders/checkout.
 *
 * line = { key, type: 'variety', pizzaId, label, qty }
 *      | { key, type: 'custom', base, sauce, cheese, veggies: [], label, detail, qty }
 */
export function CartProvider({ children }) {
  const [lines, setLines] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch {
      return [];
    }
  });

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(lines)), [lines]);

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      add: (line) =>
        setLines((cur) => {
          // Merge identical varieties
          if (line.type === 'variety') {
            const hit = cur.find((l) => l.type === 'variety' && l.pizzaId === line.pizzaId);
            if (hit) return cur.map((l) => (l === hit ? { ...l, qty: Math.min(10, l.qty + line.qty) } : l));
          }
          return [...cur, { ...line, key: crypto.randomUUID() }];
        }),
      setQty: (key, qty) =>
        setLines((cur) => cur.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l))),
      remove: (key) => setLines((cur) => cur.filter((l) => l.key !== key)),
      clear: () => setLines([]),
      // Shape expected by the API
      toPayload: () =>
        lines.map((l) =>
          l.type === 'variety'
            ? { type: 'variety', pizzaId: l.pizzaId, qty: l.qty }
            : { type: 'custom', base: l.base, sauce: l.sauce, cheese: l.cheese, veggies: l.veggies, qty: l.qty }
        ),
    }),
    [lines]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
