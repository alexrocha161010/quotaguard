import { createContext, useContext } from 'react';

// Grupos do usuário (cards da home, busca do topo e sininho).
export const GroupsCtx = createContext(null);
export const useGroups = () => useContext(GroupsCtx);
