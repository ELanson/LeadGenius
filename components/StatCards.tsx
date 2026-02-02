
import React from 'react';
import { Users, Globe, CreditCard, TrendingUp } from 'lucide-react';
import { ExtractionStats } from '../types';

interface StatCardsProps {
  stats: ExtractionStats;
}

export const StatCards: React.FC<StatCardsProps> = ({ stats }) => {
  const items = [
    { label: 'Total Leads', value: stats.totalLeads, icon: Users, color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
    { label: 'Web Scraped', value: stats.webLeads, icon: Globe, color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
    { label: 'Card Scans', value: stats.cardLeads, icon: CreditCard, color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
    { label: 'Activity', value: stats.recentActivity, icon: TrendingUp, color: 'text-purple-500', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {items.map((item) => (
        <div key={item.label} className={`group p-8 rounded-[2.5rem] border backdrop-blur-md transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl dark:bg-slate-900/40 bg-white/70 ${item.border}`}>
          <div className={`${item.bg} w-14 h-14 rounded-2xl flex items-center justify-center mb-6 transition-transform group-hover:scale-110`}>
            <item.icon className={`w-7 h-7 ${item.color}`} />
          </div>
          <div>
            <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-1">{item.label}</p>
            <p className="text-3xl font-black tracking-tight dark:text-white text-slate-900">{item.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
};
