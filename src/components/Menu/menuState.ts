import { create } from 'zustand';
interface MenuState { index: number; preview: { team: string; player: string; focus: 'head' | 'body' | 'feet'; back: boolean } | null }
export const useMenu = create<MenuState>(() => ({ index: 0, preview: null }));
