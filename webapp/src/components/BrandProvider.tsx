'use client';
import { createContext, useContext } from 'react';
import { DEFAULT_BRAND, type Brand } from '@/lib/theme';

const Ctx = createContext<Brand>(DEFAULT_BRAND);
/** Company name, tagline … for client screens (filled by the root layout, so nothing flickers). */
export function BrandProvider({ brand, children }: { brand: Brand; children: React.ReactNode }) { return <Ctx.Provider value={brand}>{children}</Ctx.Provider>; }
export const useBrand = () => useContext(Ctx);
