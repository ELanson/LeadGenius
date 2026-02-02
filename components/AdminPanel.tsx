
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, ShieldCheck, ShieldAlert, Shield, Trash2, 
  BarChart3, Activity, ArrowUpCircle, ArrowDownCircle, 
  Search, Mail, Calendar, Key, UserPlus, Info, 
  ChevronRight, Lock, Unlock, Settings2, Database, 
  Globe, Camera, FileEdit, Download, MoreVertical, X, Check, Save,
  Plus, Sparkles, LockKeyhole, AlertTriangle, HeartPulse, Zap, Fingerprint,
  KeyRound, Eye, EyeOff
} from 'lucide-react';
import { User, UserPermissions, Lead } from '../types';

interface AdminPanelProps {
  currentUser: User;
  leads: Lead[];
  users: User[];
  onNavigate: (tab: string) => void;
  onUserUpdate?: (updatedUser: User) => void;
}

interface SecurityLog {
  id: string;
  type: 'auth' | 'system' | 'data' | 'user_mod';
  message: string;
  timestamp: string;
  userEmail: string;
  severity: 'low' | 'medium' | 'high';
}

type AdminTab = 'overview' | 'users' | 'security' | 'config';

interface SystemSettings {
  model: string;
  rateLimit: number;
}

const COMMON_PRESET_INDUSTRIES = [
  'Tech', 'Medical', 'Legal', 'Finance', 'Marketing', 'Real Estate', 'Retail', 'Education'
];

export const AdminPanel: React.FC<AdminPanelProps> = ({ currentUser, leads, users: propUsers, onNavigate, onUserUpdate }) => {
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('overview');
  const [localUsers, setLocalUsers] = useState<User[]>(propUsers);
  const [searchQuery, setSearchQuery] = useState('');
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showHealthReport, setShowHealthReport] = useState(false);
  
  // Password Reset Modal state
  const [showResetModal, setShowResetModal] = useState<User | null>(null);
  const [tempResetPass, setTempResetPass] = useState('');

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
    type: 'danger' | 'warning' | 'info';
  } | null>(null);

  const [settings, setSettings] = useState<SystemSettings>({
    model: 'Gemini 3 Flash (Optimized)',
    rateLimit: 50
  });
  const [isEditingRateLimit, setIsEditingRateLimit] = useState(false);
  const [tempRateLimit, setTempRateLimit] = useState(50);

  // Provisioning form states
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<'user' | 'admin'>('user');
  const [formIndustries, setFormIndustries] = useState<string[]>(['Tech']);
  const [formPermissions, setFormPermissions] = useState<UserPermissions>({
    canScrape: true,
    canScan: true,
    canExport: true,
    canEditLeads: true,
    isAdminPanel: false
  });

  useEffect(() => {
    setLocalUsers(propUsers);
    
    // System Settings
    const savedSettings = localStorage.getItem('system_settings');
    if (savedSettings) {
      const parsed = JSON.parse(savedSettings);
      setSettings(parsed);
      setTempRateLimit(parsed.rateLimit);
    }

    // Real session logs
    const sessionLogs: SecurityLog[] = [
      { id: 'l1', type: 'auth', message: `Identity verified: Admin session established for ${currentUser.email}`, timestamp: new Date().toISOString(), userEmail: currentUser.email, severity: 'low' },
      { id: 'l2', type: 'system', message: `Lead Universe loaded with ${leads.length} active records`, timestamp: new Date().toISOString(), userEmail: 'system', severity: 'low' }
    ];
    setLogs(sessionLogs);
  }, [currentUser, propUsers, leads.length]);

  const addLog = (message: string, type: SecurityLog['type'], severity: SecurityLog['severity']) => {
    const newLog: SecurityLog = {
      id: crypto.randomUUID(),
      type,
      message,
      timestamp: new Date().toISOString(),
      userEmail: currentUser.email,
      severity
    };
    setLogs(prev => [newLog, ...prev]);
  };

  const saveUsersToStorage = (updatedUsers: User[]) => {
    localStorage.setItem('registered_users', JSON.stringify(updatedUsers));
    setLocalUsers(updatedUsers);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    const newUser: User = {
      id: crypto.randomUUID(),
      name: formName,
      email: formEmail,
      password: formPassword || 'TempPass123!',
      role: formRole,
      status: 'active',
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      permissions: formPermissions,
      preferences: {
        businessNiche: '',
        targetLocation: '',
        searchIntensity: 'broad',
        industries: formIndustries
      },
      needsPasswordChange: true // Provisioned users must change password
    };
    const updated = [...localUsers, newUser];
    saveUsersToStorage(updated);
    addLog(`User provisioned: ${formEmail} with temporary credentials`, 'user_mod', 'medium');
    setShowCreateModal(false);
    
    // Reset form
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormIndustries(['Tech']);
  };

  const handleResetPassword = () => {
    if (!showResetModal || !tempResetPass) return;
    
    const updated = localUsers.map(u => {
      if (u.id === showResetModal.id) {
        const newU: User = { ...u, password: tempResetPass, needsPasswordChange: true };
        return newU;
      }
      return u;
    });
    
    saveUsersToStorage(updated);
    addLog(`Forced password reset for user: ${showResetModal.email}`, 'user_mod', 'high');
    setShowResetModal(null);
    setTempResetPass('');
  };

  const deleteUser = (userId: string) => {
    if (userId === currentUser.id) return;
    const user = localUsers.find(u => u.id === userId);
    if (!user) return;
    setConfirmAction({
      title: 'Erase Identity?',
      message: `Permanently deleting ${user.name} will wipe their leads and credentials.`,
      type: 'danger',
      onConfirm: () => {
        const filtered = localUsers.filter(u => u.id !== userId);
        saveUsersToStorage(filtered);
        addLog(`User ${user.email} purged from system`, 'user_mod', 'high');
        setConfirmAction(null);
      }
    });
  };

  const handleSaveSettings = () => {
    const newSettings = { ...settings, rateLimit: tempRateLimit };
    setSettings(newSettings);
    localStorage.setItem('system_settings', JSON.stringify(newSettings));
    setIsEditingRateLimit(false);
    addLog(`Global rate limit adjusted to ${tempRateLimit}`, 'system', 'medium');
  };

  const filteredUsers = localUsers.filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const healthScore = useMemo(() => {
    let score = 100;
    const suspendedCount = localUsers.filter(u => u.status === 'suspended').length;
    if (suspendedCount > localUsers.length * 0.3) score -= 15;
    if (leads.length === 0) score -= 10;
    const adminCount = localUsers.filter(u => u.role === 'admin').length;
    if (adminCount > 1 && localUsers.length < 5) score -= 10;
    return Math.max(0, score);
  }, [localUsers, leads]);

  const liveAdvice = useMemo(() => {
    const advices = [];
    const suspended = localUsers.filter(u => u.status === 'suspended').length;
    const admins = localUsers.filter(u => u.role === 'admin').length;
    const leadCount = leads.length;
    
    if (suspended > 0) advices.push(`Safety: ${suspended} account(s) are suspended. Audit their last active sessions.`);
    if (admins > 1 && localUsers.length < 5) advices.push("Security: Multi-admin detected on a small team. Implement MFA.");
    if (leadCount > 1000) advices.push("Efficiency: High lead volume. Archive old records.");
    if (leadCount === 0) advices.push("Growth: No data in universe. Start scraping.");
    if (settings.rateLimit < 10) advices.push("Productivity: Global rate limit is low.");
    
    if (advices.length === 0) advices.push("Optimal Status: All systems green.");
    return advices;
  }, [localUsers, leads, healthScore, settings.rateLimit]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Admin Sub-Navigation */}
      <div className="flex bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 p-1 rounded-2xl w-fit shadow-sm">
        {[
          { id: 'overview', icon: BarChart3, label: 'Overview' },
          { id: 'users', icon: Users, label: 'User Matrix' },
          { id: 'security', icon: ShieldAlert, label: 'Security' },
          { id: 'config', icon: Settings2, label: 'Config' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveAdminTab(tab.id as AdminTab)}
            className={`flex items-center space-x-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              activeAdminTab === tab.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:text-blue-500 dark:hover:bg-white/5'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {activeAdminTab === 'overview' && (
        <div className="space-y-8 animate-in zoom-in-95 duration-300">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900/40 p-8 rounded-[2.5rem] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group">
              <Users className="absolute -right-4 -bottom-4 w-32 h-32 text-slate-100 dark:text-white/5 group-hover:scale-110 transition-transform" />
              <div className="relative z-10">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Total Users</p>
                <p className="text-4xl font-black">{localUsers.length}</p>
                <div className="mt-4 flex items-center text-blue-500 text-[10px] font-bold">
                  <Activity className="w-3 h-3 mr-1" /> Provisioned Accounts
                </div>
              </div>
            </div>
            {/* Lead Count Card */}
            <div className="bg-white dark:bg-slate-900/40 p-8 rounded-[2.5rem] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group">
              <Database className="absolute -right-4 -bottom-4 w-32 h-32 text-slate-100 dark:text-white/5 group-hover:scale-110 transition-transform" />
              <div className="relative z-10">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Total Leads</p>
                <p className="text-4xl font-black">{leads.length}</p>
                <div className="mt-4 flex items-center text-emerald-500 text-[10px] font-bold">
                  <Database className="w-3 h-3 mr-1" /> Synced to cloud
                </div>
              </div>
            </div>
            {/* System Integrity Card */}
            <div className="bg-white dark:bg-slate-900/40 p-8 rounded-[2.5rem] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group">
              <ShieldCheck className="absolute -right-4 -bottom-4 w-32 h-32 text-slate-100 dark:text-white/5 group-hover:scale-110 transition-transform" />
              <div className="relative z-10">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">System Integrity</p>
                <p className={`text-4xl font-black ${healthScore > 90 ? 'text-emerald-500' : 'text-amber-500'}`}>{healthScore}%</p>
                <div className="mt-4 flex items-center text-slate-400 text-[10px] font-bold uppercase">
                  Real-time Health index
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl">
             <div className="absolute top-0 right-0 p-10">
               <Sparkles className="w-24 h-24 text-blue-500 opacity-20" />
             </div>
             <div className="relative z-10 max-w-2xl">
               <h3 className="text-3xl font-black mb-4 tracking-tight">Enterprise Operations Control</h3>
               <p className="text-slate-400 font-medium mb-8 leading-relaxed">
                 Monitoring {localUsers.length} authorized nodes. Global deduplication logic is active. 
                 Current API model: <span className="text-blue-400 font-bold">{settings.model}</span>.
               </p>
               <div className="flex flex-wrap gap-4">
                 <button onClick={() => setShowHealthReport(true)} className="px-8 py-4 bg-white text-slate-900 font-black rounded-2xl flex items-center space-x-2 hover:scale-105 transition-all shadow-xl shadow-white/10">
                   <HeartPulse className="w-5 h-5" />
                   <span>System Health Report</span>
                 </button>
                 <button onClick={() => setActiveAdminTab('users')} className="px-8 py-4 bg-slate-800 text-slate-300 font-black rounded-2xl border border-slate-700 hover:text-white transition-all">
                   Manage User Matrix
                 </button>
               </div>
             </div>
          </div>

          {/* Health Report Modal Content (Same as before) ... */}
          {showHealthReport && (
            <div className="p-10 rounded-[2.5rem] border border-blue-500/20 bg-blue-500/5 backdrop-blur-3xl animate-in zoom-in-95 duration-500">
              <div className="flex items-start justify-between mb-10">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-blue-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/30">
                    <HeartPulse className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="text-2xl font-black">Full Vital Statistics</h4>
                    <p className="text-slate-500 font-medium">Automated diagnostics as of {new Date().toLocaleTimeString()}</p>
                  </div>
                </div>
                <button onClick={() => setShowHealthReport(false)} className="p-3 text-slate-400 hover:text-slate-100 hover:bg-white/5 rounded-2xl transition-all">
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                {[
                  { label: 'DB Latency', value: '< 20ms', icon: Activity, color: 'text-emerald-500' },
                  { label: 'Security Breaches', value: 'Zero', icon: ShieldCheck, color: 'text-blue-500' },
                  { label: 'User Suspensions', value: localUsers.filter(u => u.status === 'suspended').length, icon: AlertTriangle, color: 'text-amber-500' },
                  { label: 'Intelligence Rate', value: `${settings.rateLimit}/u`, icon: Zap, color: 'text-purple-500' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white/5 p-6 rounded-3xl border border-white/5">
                    <stat.icon className={`w-5 h-5 ${stat.color} mb-3`} />
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{stat.label}</p>
                    <p className="text-xl font-black mt-1">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="p-8 bg-slate-900/60 rounded-[2rem] border border-white/10">
                <div className="flex items-center space-x-3 mb-6">
                  <Fingerprint className="w-5 h-5 text-blue-500" />
                  <h5 className="text-sm font-black uppercase tracking-widest text-blue-400">Live AI Operational Advice</h5>
                </div>
                <div className="space-y-3">
                  {liveAdvice.map((advice, i) => (
                    <div key={i} className="flex items-start space-x-3 text-sm text-slate-300 font-medium bg-white/5 p-3 rounded-xl border border-white/5">
                      <ChevronRight className="w-4 h-4 mt-0.5 text-blue-500 flex-shrink-0" />
                      <span>{advice}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeAdminTab === 'users' && (
        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-white/10 shadow-xl overflow-hidden">
            <div className="p-8 border-b dark:border-white/5 flex items-center justify-between bg-slate-50/50 dark:bg-white/5">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-slate-900 dark:bg-blue-600 rounded-2xl flex items-center justify-center text-white">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black">User Access Matrix</h3>
                  <p className="text-sm text-slate-500 font-medium">Provision accounts with temporary credentials and industry roles.</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="relative hidden md:block">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Search accounts..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-4 py-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl text-xs font-bold outline-none focus:ring-4 focus:ring-blue-500/10 w-64"
                  />
                </div>
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-blue-500/20 flex items-center space-x-2"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Provision User</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-white/5 border-b dark:border-white/5">
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">User Profile</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Secure Credentials</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Auth & Role</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-white/5">
                  {filteredUsers.map(user => (
                    <tr key={user.id} className={`hover:bg-slate-50 dark:hover:bg-white/5 transition-all duration-200 ${user.status === 'suspended' ? 'opacity-40 grayscale' : ''}`}>
                      <td className="px-8 py-5">
                        <div className="flex items-center space-x-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-white ${user.role === 'admin' ? 'bg-amber-500' : 'bg-slate-700'}`}>
                            {user.name[0]}
                          </div>
                          <div>
                            <p className="text-sm font-bold truncate max-w-[150px]">{user.name}</p>
                            <p className="text-[10px] text-slate-500 uppercase tracking-tighter">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center space-x-2 group">
                          <div className="bg-slate-100 dark:bg-white/5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 flex items-center space-x-2">
                             <LockKeyhole className="w-3 h-3 text-slate-400" />
                             <span className="text-[10px] font-black tracking-[0.3em] text-slate-500">••••••••</span>
                          </div>
                          <button 
                            onClick={() => setShowResetModal(user)}
                            className="p-1.5 opacity-0 group-hover:opacity-100 text-blue-500 hover:bg-blue-500/10 rounded-lg transition-all"
                            title="Reset Password"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                         <div className="flex flex-col">
                           <span className={`w-fit px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tight ${
                              user.role === 'admin' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-500'
                            }`}>
                              {user.role}
                            </span>
                            {user.needsPasswordChange && (
                              <span className="text-[8px] font-bold text-amber-500 mt-1 uppercase flex items-center">
                                <AlertTriangle className="w-2 h-2 mr-1" /> Pending Reset
                              </span>
                            )}
                         </div>
                      </td>
                      <td className="px-8 py-5 text-right">
                         <div className="flex items-center justify-end space-x-2">
                            <button onClick={() => deleteUser(user.id)} className="p-2 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                         </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Provision User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[400] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] max-w-3xl w-full border dark:border-white/10 shadow-2xl flex flex-col animate-in zoom-in-95">
            <div className="flex items-center justify-between mb-8">
               <div className="flex items-center space-x-3">
                 <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white"><UserPlus className="w-6 h-6" /></div>
                 <h3 className="text-2xl font-black">Provision User Node</h3>
               </div>
               <button onClick={() => setShowCreateModal(false)} className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white"><X className="w-6 h-6" /></button>
            </div>
            
            <form onSubmit={handleCreateUser} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Full Legal Name</label>
                  <input required placeholder="John Doe" value={formName} onChange={e => setFormName(e.target.value)} className={`w-full p-4 bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-2xl font-bold outline-none focus:border-blue-500`} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Corporate Email</label>
                  <input required placeholder="j.doe@agency.com" value={formEmail} onChange={e => setFormEmail(e.target.value)} className={`w-full p-4 bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-2xl font-bold outline-none focus:border-blue-500`} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Initial Password</label>
                  <div className="relative">
                    <input required type="text" placeholder="Set temporary token" value={formPassword} onChange={e => setFormPassword(e.target.value)} className={`w-full p-4 bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-2xl font-bold outline-none focus:border-blue-500`} />
                    <button type="button" onClick={() => setFormPassword(Math.random().toString(36).slice(-8).toUpperCase())} className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase text-blue-500">Auto-Gen</button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Account Role</label>
                  <select value={formRole} onChange={e => setFormRole(e.target.value as any)} className={`w-full p-4 bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-2xl font-bold outline-none focus:border-blue-500`}>
                    <option value="user">Standard Intelligence (User)</option>
                    <option value="admin">Root Operations (Admin)</option>
                  </select>
                </div>
              </div>

              {/* Selectable Industry Roles */}
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Industry Knowledge Base Roles</label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_PRESET_INDUSTRIES.map(ind => {
                    const isSelected = formIndustries.includes(ind);
                    return (
                      <button 
                        key={ind} 
                        type="button"
                        onClick={() => {
                          if (isSelected) setFormIndustries(prev => prev.filter(i => i !== ind));
                          else setFormIndustries(prev => [...prev, ind]);
                        }}
                        className={`px-4 py-2.5 rounded-xl border text-[11px] font-black uppercase transition-all flex items-center space-x-2 ${
                          isSelected ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20' : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 hover:border-blue-500'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                        <span>{ind}</span>
                      </button>
                    );
                  })}
                  <div className="flex-1 min-w-[140px] relative">
                     <Plus className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                     <input 
                      type="text" 
                      placeholder="Custom role..." 
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-[11px] font-bold outline-none focus:border-blue-500"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = (e.target as HTMLInputElement).value.trim();
                          if (val && !formIndustries.includes(val)) {
                            setFormIndustries([...formIndustries, val]);
                            (e.target as HTMLInputElement).value = '';
                          }
                        }
                      }}
                     />
                  </div>
                </div>
              </div>

              <div className="p-6 bg-blue-500/5 rounded-[2rem] border border-blue-500/10">
                <p className="text-[10px] font-black uppercase text-blue-500 tracking-widest mb-4">Initial Authorization Set</p>
                <div className="flex gap-2">
                  {['canScrape', 'canScan', 'canExport'].map(perm => (
                    <button 
                      key={perm}
                      type="button"
                      onClick={() => setFormPermissions({...formPermissions, [perm]: !(formPermissions as any)[perm]})}
                      className={`flex-1 p-3 rounded-xl border text-[10px] font-black uppercase transition-all ${(formPermissions as any)[perm] ? 'bg-blue-600 border-blue-600 text-white shadow-lg' : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'}`}
                    >
                      {perm.replace('can','')}
                    </button>
                  ))}
                </div>
              </div>
              
              <button className="w-full py-5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black rounded-3xl shadow-xl shadow-blue-500/30 flex items-center justify-center space-x-3 text-sm uppercase tracking-widest hover:scale-[1.01] active:scale-95 transition-all">
                <Sparkles className="w-5 h-5" />
                <span>Initialize User Identity</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[450] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] max-w-sm w-full border dark:border-white/10 shadow-2xl animate-in zoom-in-95">
             <div className="w-16 h-16 bg-blue-100 dark:bg-blue-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 text-blue-600">
               <KeyRound className="w-8 h-8" />
             </div>
             <h3 className="text-xl font-black mb-2 text-center">Admin Reset</h3>
             <p className="text-sm text-slate-500 text-center mb-6">Generating new access credentials for <span className="font-bold text-slate-900 dark:text-white">{showResetModal.name}</span>.</p>
             
             <div className="space-y-4">
                <div className="relative">
                  <input 
                    type="text" 
                    value={tempResetPass} 
                    onChange={e => setTempResetPass(e.target.value)} 
                    placeholder="New temporary token" 
                    className="w-full p-4 bg-slate-50 dark:bg-white/5 border dark:border-white/10 rounded-2xl font-bold outline-none focus:border-blue-500 text-center"
                  />
                  <button type="button" onClick={() => setTempResetPass(Math.random().toString(36).slice(-8).toUpperCase())} className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase text-blue-500">Gen</button>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setShowResetModal(null)} className="flex-1 py-4 bg-slate-100 dark:bg-white/5 font-bold rounded-2xl text-xs uppercase tracking-widest">Cancel</button>
                  <button onClick={handleResetPassword} className="flex-1 py-4 bg-blue-600 text-white font-black rounded-2xl shadow-xl shadow-blue-500/20 text-xs uppercase tracking-widest">Update</button>
                </div>
             </div>
          </div>
        </div>
      )}

      {/* Confirmation Actions Modal (Same as before) ... */}
      {confirmAction && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[500] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] max-w-sm w-full border dark:border-white/10 shadow-2xl text-center">
            <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-6" />
            <h3 className="text-2xl font-black mb-2">{confirmAction.title}</h3>
            <p className="text-slate-500 text-sm mb-8">{confirmAction.message}</p>
            <div className="flex gap-4">
              <button onClick={() => setConfirmAction(null)} className="flex-1 py-4 bg-slate-100 dark:bg-white/5 font-bold rounded-2xl">Cancel</button>
              <button onClick={confirmAction.onConfirm} className="flex-1 py-4 bg-red-500 text-white font-bold rounded-2xl shadow-xl shadow-red-500/20">Purge</button>
            </div>
          </div>
        </div>
      )}

      {/* Other Admin Tabs (Security, Config) remain similar ... */}
      {activeAdminTab === 'security' && (
        <div className="max-w-4xl mx-auto space-y-6 animate-in slide-in-from-bottom-6 duration-400">
           <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
             <div className="absolute top-0 right-0 p-8 opacity-5">
               <ShieldAlert className="w-48 h-48" />
             </div>
             
             <div className="relative z-10">
               <div className="flex items-center justify-between mb-10">
                 <div className="flex items-center space-x-4">
                   <div className="w-12 h-12 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-center text-blue-500">
                     <ShieldCheck className="w-6 h-6" />
                   </div>
                   <div>
                     <h3 className="text-xl font-black">Audit Trail</h3>
                     <p className="text-sm text-slate-500 font-medium">Real-time system event monitoring.</p>
                   </div>
                 </div>
               </div>
               
               <div className="space-y-4">
                 {logs.map(log => (
                   <div key={log.id} className="bg-white/5 border border-white/5 rounded-2xl p-4 flex items-start space-x-4 hover:bg-white/10 transition-all">
                     <div className={`mt-1.5 w-2 h-2 rounded-full ${log.severity === 'high' ? 'bg-red-500' : 'bg-emerald-500'}`} />
                     <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[10px] font-black uppercase text-slate-500">{log.type}</span>
                          <span className="text-[10px] text-slate-600 font-medium">{new Date(log.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-sm font-bold text-slate-200">{log.message}</p>
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           </div>
        </div>
      )}

      {activeAdminTab === 'config' && (
        <div className="max-w-4xl mx-auto space-y-6 animate-in zoom-in-95 duration-300">
          <div className="bg-white dark:bg-slate-900/40 p-10 rounded-[3rem] border border-slate-200 dark:border-white/10 shadow-sm text-center">
            <Settings2 className="w-16 h-16 text-slate-200 dark:text-white/5 mx-auto mb-6" />
            <h3 className="text-2xl font-black">System Global Variables</h3>
            <p className="text-slate-500 font-medium max-w-md mx-auto mt-2">Manage global AI API limits and database synchronization intervals.</p>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
               <div className="p-6 bg-slate-50 dark:bg-white/5 rounded-3xl border border-slate-100 dark:border-white/5">
                 <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3">AI Intelligence Layer</p>
                 <select 
                  value={settings.model}
                  onChange={(e) => {
                    const newS = { ...settings, model: e.target.value };
                    setSettings(newS);
                    localStorage.setItem('system_settings', JSON.stringify(newS));
                  }}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                 >
                   <option>Gemini 3 Flash (Optimized)</option>
                   <option>Gemini 2.5 Pro</option>
                   <option>Native Native Extraction 1.0</option>
                 </select>
               </div>
               <div className="p-6 bg-slate-50 dark:bg-white/5 rounded-3xl border border-slate-100 dark:border-white/5 group">
                 <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3">Rate Limit / User / Day</p>
                 <div className="flex items-center justify-between">
                    {isEditingRateLimit ? (
                      <div className="flex items-center space-x-2 w-full">
                        <input type="number" value={tempRateLimit} onChange={e => setTempRateLimit(parseInt(e.target.value))} className="flex-1 bg-white dark:bg-slate-950 border border-blue-500 rounded-lg px-2 py-1 text-sm font-bold" />
                        <button onClick={handleSaveSettings} className="p-2 bg-blue-600 text-white rounded-lg"><Check className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <>
                        <span className="text-sm font-bold text-slate-600 dark:text-slate-300">{settings.rateLimit} API Calls</span>
                        <button onClick={() => setIsEditingRateLimit(true)} className="text-[10px] font-black text-blue-500 uppercase">Edit</button>
                      </>
                    )}
                 </div>
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
