
import React, { useState, useEffect } from 'react';
import { X, User, Mail, Phone, MapPin, Briefcase, RefreshCw, Plus, Minus, AlertCircle, ArrowRight, Check, ChevronRight, Globe } from 'lucide-react';
import { Lead } from '../types';

interface DuplicateReviewModalProps {
  conflicts: { newLead: Lead, existingLead: Lead }[];
  onResolve: (id: string, action: 'skip' | 'update' | 'add_new', updatedData?: Partial<Lead>) => void;
  onClose: () => void;
}

type MergeAction = 'keep' | 'overwrite' | 'merge';

export const DuplicateReviewModal: React.FC<DuplicateReviewModalProps> = ({ conflicts, onResolve, onClose }) => {
  if (conflicts.length === 0) {
    onClose();
    return null;
  }

  const { newLead, existingLead } = conflicts[0];
  const [strategies, setStrategies] = useState<Record<string, MergeAction>>({
    name: 'keep',
    email: 'merge',
    phone: 'merge',
    address: 'merge',
    website: 'keep',
    industry: 'keep',
    notes: 'merge'
  });

  const [preview, setPreview] = useState<Partial<Lead>>({});

  useEffect(() => {
    const computePreview = () => {
      const result: Partial<Lead> = { ...existingLead };
      
      const fields: (keyof Lead)[] = ['name', 'email', 'phone', 'address', 'website', 'industry', 'notes'];
      
      fields.forEach(field => {
        const action = strategies[field];
        const newVal = newLead[field] || '';
        const oldVal = (existingLead[field] || '').toString();

        if (action === 'overwrite') {
          (result as any)[field] = newVal;
        } else if (action === 'merge') {
          if (newVal && oldVal && newVal !== oldVal) {
            // Check if newVal is already part of oldVal
            const items = oldVal.split(/[,|\n]/).map(s => s.trim().toLowerCase());
            if (!items.includes(newVal.toString().trim().toLowerCase())) {
              (result as any)[field] = `${oldVal}\n${newVal}`;
            }
          } else if (newVal && !oldVal) {
            (result as any)[field] = newVal;
          }
        }
      });
      
      setPreview(result);
    };

    computePreview();
  }, [strategies, newLead, existingLead]);

  const handleToggle = (field: string, action: MergeAction) => {
    setStrategies(prev => ({ ...prev, [field]: action }));
  };

  const FieldRow = ({ label, icon: Icon, field }: { label: string, icon: any, field: keyof Lead }) => {
    const oldVal = existingLead[field];
    const newVal = newLead[field];
    const currentAction = strategies[field];
    
    if (!newVal || newVal === oldVal) return null;

    return (
      <div className="group bg-white border border-slate-200 rounded-2xl p-4 transition-all hover:border-blue-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <Icon className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</span>
          </div>
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button 
              onClick={() => handleToggle(field, 'keep')}
              className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${currentAction === 'keep' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Keep
            </button>
            <button 
              onClick={() => handleToggle(field, 'overwrite')}
              className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${currentAction === 'overwrite' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Overwrite
            </button>
            <button 
              onClick={() => handleToggle(field, 'merge')}
              className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${currentAction === 'merge' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Merge
            </button>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4 items-center">
          <div className="text-sm text-slate-400 italic truncate" title={oldVal?.toString()}>
            {oldVal || '(Empty)'}
          </div>
          <div className="flex items-center space-x-2 text-sm font-medium text-slate-900 overflow-hidden">
            <ArrowRight className="w-3 h-3 text-blue-500 flex-shrink-0" />
            <span className="truncate" title={newVal?.toString()}>{newVal}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-slate-50 rounded-[2.5rem] max-w-5xl w-full shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-white">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-amber-100 rounded-2xl flex items-center justify-center text-amber-600">
              <RefreshCw className="w-6 h-6 animate-spin-slow" />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900">Manual Field Merge</h3>
              <p className="text-xs text-slate-500 font-medium">{conflicts.length} conflict(s) remaining to resolve</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-900 transition-colors bg-slate-100 rounded-xl">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          
          {/* Left: Conflict Resolution */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between px-2">
              <span className="text-sm font-black text-slate-400 uppercase tracking-widest">Conflicting Fields</span>
              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-full">New data found in blue</span>
            </div>
            
            <div className="space-y-3">
              <FieldRow label="Full Name" icon={User} field="name" />
              <FieldRow label="Email Address" icon={Mail} field="email" />
              <FieldRow label="Phone Number" icon={Phone} field="phone" />
              <FieldRow label="Physical Address" icon={MapPin} field="address" />
              <FieldRow label="Website" icon={Globe} field="website" />
              <FieldRow label="Industry" icon={Briefcase} field="industry" />
            </div>

            {Object.values(strategies).every(a => a === 'keep') && (
              <div className="bg-white border border-slate-200 p-8 rounded-[2rem] text-center space-y-2">
                <Check className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="font-bold text-slate-900">Data Matches Exactly</p>
                <p className="text-sm text-slate-500">All fields are identical or you've chosen to keep everything.</p>
              </div>
            )}
          </div>

          {/* Right: Preview & Actions */}
          <div className="w-full lg:w-[380px] bg-white border-l border-slate-200 p-6 flex flex-col">
            <div className="mb-6">
              <span className="text-sm font-black text-slate-400 uppercase tracking-widest block mb-4">Resulting Record</span>
              <div className="bg-slate-50 rounded-[2rem] p-6 border border-slate-100 space-y-4 shadow-inner">
                <div className="flex items-center space-x-4">
                   <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center text-white text-xl font-bold shadow-lg">
                    {preview.name?.[0]?.toUpperCase()}
                   </div>
                   <div className="flex-1 min-w-0">
                     <p className="font-black text-slate-900 truncate text-lg">{preview.name}</p>
                     <p className="text-blue-600 text-xs font-bold uppercase tracking-tight">{preview.industry}</p>
                   </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-200">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase">Emails</p>
                    {preview.email?.split(/[\n,]/).map((e, i) => e && <div key={i} className="text-sm text-slate-700 font-medium flex items-center"><div className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-2" />{e.trim()}</div>)}
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase">Phones</p>
                    {preview.phone?.split(/[\n,]/).map((p, i) => p && <div key={i} className="text-sm text-slate-700 font-medium flex items-center"><div className="w-1.5 h-1.5 bg-indigo-500 rounded-full mr-2" />{p.trim()}</div>)}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-auto space-y-3">
               <button 
                onClick={() => onResolve(newLead.id, 'update', preview)}
                className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl shadow-xl shadow-blue-500/20 transition-all flex items-center justify-center space-x-2 active:scale-95"
              >
                <Check className="w-5 h-5" />
                <span>Save Merged Record</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button 
                  onClick={() => onResolve(newLead.id, 'skip')}
                  className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl text-xs transition-all"
                >
                  Discard New
                </button>
                <button 
                  onClick={() => onResolve(newLead.id, 'add_new')}
                  className="py-3 bg-slate-900 hover:bg-black text-white font-bold rounded-xl text-xs transition-all"
                >
                  Add Separate
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
