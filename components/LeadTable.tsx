
import React, { useState } from 'react';
import { Lead } from '../types';
import { Mail, Phone, MapPin, Globe, Trash2, ChevronUp, ChevronDown, CheckSquare, Square, Briefcase, StickyNote, Save, X, AlertTriangle, Pencil, Lock } from 'lucide-react';
import { SortKey, SortDirection } from '../App';

interface LeadTableProps {
  leads: Lead[];
  onDelete: (id: string) => void;
  onSort?: (key: SortKey) => void;
  onUpdateLead?: (id: string, updates: Partial<Lead>) => void;
  sortConfig?: { key: SortKey; direction: SortDirection };
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
  availableIndustries?: string[];
  onAddGlobalIndustry?: (industry: string) => void;
  readOnly?: boolean;
}

export const LeadTable: React.FC<LeadTableProps> = ({ 
  leads, onDelete, onSort, onUpdateLead, sortConfig, selectedIds = new Set(),
  onToggleSelect, onToggleSelectAll, availableIndustries = [], readOnly = false
}) => {
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [tempLead, setTempLead] = useState<Partial<Lead>>({});
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);

  const renderSortIcon = (key: SortKey) => {
    if (!sortConfig || sortConfig.key !== key) return null;
    return sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />;
  };

  const handleSave = (id: string) => {
    onUpdateLead?.(id, tempLead);
    setEditingRowId(null);
  };

  if (leads.length === 0) {
    return (
      <div className="p-20 text-center border-2 border-dashed border-slate-200 dark:border-white/10 rounded-[3rem] animate-in fade-in duration-500">
        <div className="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-400"><Briefcase className="w-8 h-8" /></div>
        <h3 className="text-xl font-black">Lead Database is Empty</h3>
        <p className="text-slate-500 mt-1">Start by scraping the web or scanning a business card.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="hidden lg:grid grid-cols-[48px_1.5fr_1fr_1.2fr_1.2fr_80px] gap-4 px-8 py-4">
        <button onClick={onToggleSelectAll} className="text-slate-400 hover:text-blue-500 flex justify-center">
          {selectedIds.size === leads.length ? <CheckSquare className="w-5 h-5 text-blue-500" /> : <Square className="w-5 h-5" />}
        </button>
        {['name', 'industry'].map(key => (
          <button key={key} onClick={() => onSort?.(key as any)} className={`text-left text-[10px] font-black uppercase tracking-widest flex items-center transition-colors ${sortConfig?.key === key ? 'text-blue-500' : 'text-slate-400 hover:text-slate-600'}`}>
            {key} {renderSortIcon(key as any)}
          </button>
        ))}
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Contact</span>
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Location & Notes</span>
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Action</span>
      </div>

      <div className="space-y-3">
        {leads.map((lead) => {
          const isEditing = editingRowId === lead.id;
          const isSelected = selectedIds.has(lead.id);

          return (
            <div key={lead.id} className={`group grid grid-cols-1 lg:grid-cols-[48px_1.5fr_1fr_1.2fr_1.2fr_80px] gap-4 p-4 lg:p-6 lg:px-8 items-start rounded-[2rem] border transition-all duration-300 hover:shadow-xl dark:bg-slate-900/40 bg-white shadow-sm border-slate-200/60 dark:border-white/5 ${isSelected ? 'ring-2 ring-blue-500/40 border-blue-500/20' : ''}`}>
              <div className="flex justify-center pt-2">
                <button onClick={() => onToggleSelect?.(lead.id)} className="text-slate-300 hover:text-blue-500">
                  {isSelected ? <CheckSquare className="w-5 h-5 text-blue-500" /> : <Square className="w-5 h-5" />}
                </button>
              </div>

              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-slate-100 to-slate-200 dark:from-white/5 dark:to-white/10 flex items-center justify-center font-black text-slate-500 text-lg overflow-hidden flex-shrink-0">
                  {lead.avatarUrl ? <img src={lead.avatarUrl} alt="" className="w-full h-full object-cover" /> : lead.name[0]}
                </div>
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <input type="text" value={tempLead.name} onChange={e => setTempLead({...tempLead, name: e.target.value})} className="w-full bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-xl px-3 py-1.5 text-sm font-bold outline-none" />
                  ) : (
                    <>
                      <p className="font-black text-lg truncate leading-tight">{lead.name}</p>
                      {lead.website && <a href={lead.website} target="_blank" className="text-xs font-bold text-blue-500 flex items-center mt-1 hover:underline"><Globe className="w-3 h-3 mr-1" /> {new URL(lead.website.startsWith('http') ? lead.website : `https://${lead.website}`).hostname}</a>}
                    </>
                  )}
                </div>
              </div>

              <div className="pt-2">
                {isEditing ? (
                  <select value={tempLead.industry} onChange={e => setTempLead({...tempLead, industry: e.target.value})} className="w-full bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-xl px-3 py-1.5 text-xs font-bold outline-none">
                    {availableIndustries.map(i => <option key={i} value={i}>{i}</option>)}
                  </select>
                ) : (
                  <span className="px-3 py-1 bg-blue-500/10 text-blue-500 border border-blue-500/20 rounded-xl text-[10px] font-black uppercase tracking-tight">{lead.industry}</span>
                )}
              </div>

              <div className="space-y-1.5 pt-1">
                {isEditing ? (
                  <div className="space-y-2">
                    <input type="text" value={tempLead.email} onChange={e => setTempLead({...tempLead, email: e.target.value})} className="w-full bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-lg px-2 py-1 text-xs outline-none" placeholder="Email" />
                    <input type="text" value={tempLead.phone} onChange={e => setTempLead({...tempLead, phone: e.target.value})} className="w-full bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-lg px-2 py-1 text-xs outline-none" placeholder="Phone" />
                  </div>
                ) : (
                  <>
                    {lead.email && <div className="flex items-center text-xs font-medium text-slate-500 truncate"><Mail className="w-3.5 h-3.5 mr-2 text-blue-400" /> {lead.email.split(/[\n,]/)[0]}</div>}
                    {lead.phone && <div className="flex items-center text-xs font-medium text-slate-500"><Phone className="w-3.5 h-3.5 mr-2 text-indigo-400" /> {lead.phone.split(/[\n,]/)[0]}</div>}
                  </>
                )}
              </div>

              <div className="pt-1">
                 {isEditing ? (
                   <textarea value={tempLead.notes} onChange={e => setTempLead({...tempLead, notes: e.target.value})} className="w-full bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-lg px-2 py-1 text-xs outline-none min-h-[60px]" placeholder="Notes" />
                 ) : (
                   <div className="space-y-1">
                     {lead.address && <div className="flex items-start text-xs text-slate-500 leading-relaxed"><MapPin className="w-3.5 h-3.5 mr-2 mt-0.5 text-amber-500 flex-shrink-0" /> <span className="line-clamp-1">{lead.address.split(/[\n,]/)[0]}</span></div>}
                     {lead.notes && <div className="flex items-start text-[11px] font-medium text-slate-400 italic line-clamp-2"><StickyNote className="w-3.5 h-3.5 mr-2 mt-0.5 flex-shrink-0" /> {lead.notes}</div>}
                   </div>
                 )}
              </div>

              <div className="flex items-center justify-end space-x-1 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {readOnly ? (
                  <div className="p-2 bg-slate-100 dark:bg-white/5 rounded-xl text-slate-300"><Lock className="w-4 h-4" /></div>
                ) : isEditing ? (
                  <>
                    <button onClick={() => handleSave(lead.id)} className="p-2 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/20 active:scale-90 transition-all"><Save className="w-4 h-4" /></button>
                    <button onClick={() => setEditingRowId(null)} className="p-2 bg-slate-200 dark:bg-white/10 text-slate-500 rounded-xl active:scale-90 transition-all"><X className="w-4 h-4" /></button>
                  </>
                ) : (
                  <>
                    <button onClick={() => { setEditingRowId(lead.id); setTempLead(lead); }} className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-500/10 rounded-xl transition-all"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => setLeadToDelete(lead)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"><Trash2 className="w-4 h-4" /></button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {leadToDelete && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] border dark:border-white/10 shadow-2xl max-w-sm w-full text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-500/10 rounded-3xl flex items-center justify-center mx-auto mb-6 text-red-500"><AlertTriangle className="w-8 h-8" /></div>
            <h3 className="text-2xl font-black mb-2">Confirm Delete</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">This will permanently remove <span className="font-bold text-slate-900 dark:text-white">{leadToDelete.name}</span> from your leads cloud.</p>
            <div className="flex space-x-3">
              <button onClick={() => setLeadToDelete(null)} className="flex-1 py-4 bg-slate-100 dark:bg-white/5 font-bold rounded-2xl transition-all">Cancel</button>
              <button onClick={() => { onDelete(leadToDelete.id); setLeadToDelete(null); }} className="flex-1 py-4 bg-red-500 hover:bg-red-600 text-white font-bold rounded-2xl shadow-xl shadow-red-500/20 transition-all">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
