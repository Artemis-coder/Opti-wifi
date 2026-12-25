'use client';

// Ventes par point de vente (tableau de bord) : module séparé, chargé seulement quand le graphique
// s'affiche (recharts n'est plus dans le premier chargement de l'application).
import React from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { cn } from '@/lib/utils/cn';
import { formatAmountShort } from '@/lib/utils/format';
import type { ClientDashboard } from '@/lib/client-dashboard';

const money = formatAmountShort;

function PosTooltip({ active, payload }: { active?: boolean; payload?: { payload: ClientDashboard['by_pos'][number] }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="space-y-1 rounded-xl bg-overlay text-overlay-foreground shadow-overlay px-3 py-2 text-xs min-w-40">
      <p className="font-semibold text-foreground">{p.name}</p>
      <p className="flex justify-between gap-3 text-muted">
        Ventes <span className="font-semibold tabular-nums text-foreground">{money(p.revenue)}</span>
      </p>
      <p className="flex justify-between gap-3 text-muted">
        Encaissé <span className="font-semibold tabular-nums text-foreground">{money(p.collected)}</span>
      </p>
      <p className="flex justify-between gap-3 text-muted">
        Écart{' '}
        <span className={cn('font-semibold tabular-nums', p.gap < 0 ? 'text-danger' : 'text-success-soft-foreground')}>
          {money(p.gap)}
        </span>
      </p>
    </div>
  );
}

export function PosSalesChart({ data }: { data: ClientDashboard['by_pos'] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="14%">
        <defs>
          <linearGradient id="pos-ok" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6cc06c" />
            <stop offset="100%" stopColor="#2f8a3f" />
          </linearGradient>
          <linearGradient id="pos-gap" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e05a5a" />
            <stop offset="100%" stopColor="#c23a3a" />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          interval={0}
          tick={{ fontSize: 11, fill: '#64748b' }}
          tickFormatter={(v: string) => (v.length > 11 ? `${v.slice(0, 10)}…` : v)}
        />
        <Tooltip cursor={{ fill: 'rgba(100,116,139,0.08)' }} content={<PosTooltip />} />
        <Bar dataKey="revenue" radius={[6, 6, 0, 0]} maxBarSize={72}>
          {data.map((p) => (
            <Cell key={p.pos_id} fill={p.gap < 0 ? 'url(#pos-gap)' : 'url(#pos-ok)'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
