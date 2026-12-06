import { createContext, useContext } from 'react';

// Grupos do usuário (cards da home, busca do topo e sininho).
export const GroupsCtx = createContext(null);
export const useGroups = () => useContext(GroupsCtx);

// Calcula vagas totais, pagantes e valor por vaga considerando se o dono entra no rateio.
export function seatSplit(g) {
  const total = Number(g?.max_members) || 0;
  const ownerPays = g?.owner_pays !== false;
  const paying = ownerPays ? total : Math.max(1, total - 1);
  const raw = g?.monthly_price != null && g.monthly_price !== '' ? Number(g.monthly_price) : null;
  const price = raw != null && raw > 0 ? raw : null;
  const perSeat = price != null && paying > 0 ? price / paying : null;
  return { total, additional: Math.max(0, total - 1), ownerPays, paying, price, perSeat };
}
