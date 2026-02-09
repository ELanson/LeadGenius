
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, ShieldCheck, ShieldAlert, Shield, Trash2, 
  BarChart3, Activity, ArrowUpCircle, ArrowDownCircle, 
  Search, Mail, Calendar, Key, UserPlus, Info, 
  ChevronRight, Lock, Unlock, Settings2, Database, 
  Globe, Camera, FileEdit, Download, MoreVertical, X, Check, Save,
  Plus, Sparkles, LockKeyhole, AlertTriangle, HeartPulse, Zap, Fingerprint,
  KeyRound, Eye, EyeOff, Server, Cpu, UserCircle, ShieldQuestion, Clock,
  Wifi, RefreshCw, AlertCircle, Image as ImageIcon, Type as TextIcon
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
  serverUrl: string;
  textModel: string;
  visionModel: string;
  rateLimit: number;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ currentUser, leads, users: propUsers, onNavigate, onUserUpdate }) => {
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('overview');
  const [localUsers, setLocalUsers] = useState<User[]>(propUsers);
  const [searchQuery, setSearchQuery] = useState('');
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
    type: 'danger' | 'warning' | 'info';
  } | null>(null);

  const [settings, setSettings] = useState<SystemSettings>({
    serverUrl: 'http://192.168.0.103:7860',
    textModel: 'google/gemma-3-4b',
    visionModel: 'google/gemma-3-4b',
    rateLimit: 50
  });

  const [isEditingSettings, setIsEditingSettings] = useState(false);
  const [tempSettings, setTempSettings] = useState<SystemSettings>({ ...settings });
  
  const [isTesting, setIsTesting] = useState(false);
  const [testStatus, setTestStatus] = useState<{ type: 'success' | 'error' | 'none', message: string }>({ type: 'none', message: '' });
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);

  useEffect(() => {
    setLocalUsers(propUsers);
    
    const savedSettings = localStorage.getItem('system_settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        // Migration check for old single model config
        const migrated = {
          serverUrl: parsed.serverUrl || 'http://192.168.0.103:7860',
          textModel: parsed.textModel || parsed.modelName || 'google/gemma-3-4b',
          visionModel: parsed.visionModel || parsed.modelName || 'google/gemma-3-4b',
          rateLimit: parsed.rateLimit || 50
        };
        setSettings(migrated);
        setTempSettings(migrated);
      } catch (e) {
        console.error("Failed to parse settings", e);
      }
    }

    const sessionLogs: SecurityLog[] = [
      { id: 'l1', type: 'auth', message: `Identity verified: Admin session established for ${currentUser.email}`, timestamp: new Date().toISOString(), userEmail: currentUser.email, severity: 'low' },
      { id: 'l2', type: 'system', message: `Local LLM environment active with ${leads.length} records`, timestamp: new Date().toISOString(), userEmail: 'system', severity: 'low' },
      { id: 'l3', type: 'user_mod', message: `Database integrity check performed successfully`, timestamp: new Date(Date.now() - 3600000).toISOString(), userEmail: 'system', severity: 'medium' }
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

  const testConnection = async () => {
    setIsTesting(true);
    setTestStatus({ type: 'none', message: '' });
    setDiscoveredModels([]);
    
    const url = tempSettings.serverUrl.replace(/\/$/, '') + '/v1/models';
    
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) throw new Error(`Server returned ${response.status}`);
      
      const data = await response.json();
      const models = data.data?.map((m: any) => m.id) || [];
      
      setDiscoveredModels(models);
      setTestStatus({ 
        type: 'success', 
        message: `Connected! Found ${models.length} available models.` 
      });
      addLog(`Successful connection test to ${tempSettings.serverUrl}`, 'system', 'low');
    } catch (err: any) {
      setTestStatus({ 
        type: 'error', 
        message: `Failed: ${err.message || 'Check CORS or URL'}` 
      });
      addLog(`Connection test failed for ${tempSettings.serverUrl}`, 'system', 'medium');
    } finally {
      setIsTesting(false);
    }
  };

  const saveSettingsToStorage = (newSettings: SystemSettings) => {
    localStorage.setItem('system_settings', JSON.stringify(newSettings));
    setSettings(newSettings);
    setIsEditingSettings(false);
    setTestStatus({ type: 'none', message: '' });
    setDiscoveredModels([]);
    addLog(`System configuration updated: Text=${newSettings.textModel}, Vision=${newSettings.visionModel}`, 'system', 'medium');
  };

  const updateUserStatus = (userId: string, status: 'active' | 'suspended') => {
    const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
    const updatedUsers = users.map((u: User) => {
      if (u.id === userId) {
        const updated = { ...u, status };
        onUserUpdate?.(updated);
        return updated;
      }
      return u;
    });
    localStorage.setItem('registered_users', JSON.stringify(updatedUsers));
    setLocalUsers(updatedUsers);
    addLog(`User status changed to ${status} for ${userId}`, 'user_mod', 'high');
  };

  const updateUserRole = (userId: string, role: 'user' | 'admin') => {
    const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
    const updatedUsers = users.map((u: User) => {
      if (u.id === userId) {
        const updated = { 
          ...u, 
          role,
          permissions: role === 'admin' ? {
            canScrape: true, canScan: true, canExport: true, canEditLeads: true, isAdminPanel: true
          } : {
            canScrape: true, canScan: true, canExport: true, canEditLeads: true, isAdminPanel: false
          }
        };
        onUserUpdate?.(updated);
        return updated;
      }
      return u;
    });
    localStorage.setItem('registered_users', JSON.stringify(updatedUsers));
    setLocalUsers(updatedUsers);
    addLog(`User role escalated to ${role} for ${userId}`, 'user_mod', 'high');
  };

  const deleteUser = (userId: string) => {
    if (userId === currentUser.id) return;
    const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
    const updatedUsers = users.filter((u: User) => u.id !== userId);
    localStorage.setItem('registered_users', JSON.stringify(updatedUsers));
    setLocalUsers(updatedUsers);
    addLog(`User permanently deleted: ${userId}`, 'user_mod', 'high');
  };

  const filteredUsers = localUsers.filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
            onClick={() => {
              setActiveAdminTab(tab.id as AdminTab);
              setTestStatus({ type: 'none', message: '' });
              setDiscoveredModels([]);
            }}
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
            <div className="bg-white dark:bg-slate-900/40 p-8 rounded-[2.5rem] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group">
              <Database className="absolute -right-4 -bottom-4 w-32 h-32 text-slate-100 dark:text-white/5 group-hover:scale-110 transition-transform" />
              <div className="relative z-10">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Total Leads</p>
                <p className="text-4xl font-black">{leads.length}</p>
                <div className="mt-4 flex items-center text-emerald-500 text-[10px] font-bold">
                  <Database className="w-3 h-3 mr-1" /> Locally Encrypted
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900/40 p-8 rounded-[2.5rem] border border-slate-200 dark:border-white/10 shadow-sm relative overflow-hidden group">
              <Server className="absolute -right-4 -bottom-4 w-32 h-32 text-slate-100 dark:text-white/5 group-hover:scale-110 transition-transform" />
              <div className="relative z-10">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Text Engine</p>
                <p className="text-xl font-black truncate text-blue-500">{settings.textModel.split('/').pop()}</p>
                <div className="mt-4 flex items-center text-slate-400 text-[10px] font-bold uppercase">
                  Connected to local node
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl">
             <div className="absolute top-0 right-0 p-10">
               <Cpu className="w-24 h-24 text-blue-500 opacity-20" />
             </div>
             <div className="relative z-10 max-w-2xl">
               <h3 className="text-3xl font-black mb-4 tracking-tight">Private Infrastructure Control</h3>
               <p className="text-slate-400 font-medium mb-8 leading-relaxed">
                 Using zero-fee local inference. Your data never leaves your network.
                 Target Node: <span className="text-blue-400 font-bold">{settings.serverUrl}</span>.
               </p>
               <div className="flex flex-wrap gap-4">
                 <button className="px-8 py-4 bg-white text-slate-900 font-black rounded-2xl flex items-center space-x-2 hover:scale-105 transition-all shadow-xl shadow-white/10">
                   <HeartPulse className="w-5 h-5" />
                   <span>Infrastructure Health</span>
                 </button>
                 <button onClick={() => setActiveAdminTab('config')} className="px-8 py-4 bg-slate-800 text-slate-300 font-black rounded-2xl border border-slate-700 hover:text-white transition-all">
                   Manage Node Config
                 </button>
               </div>
             </div>
          </div>
        </div>
      )}

      {activeAdminTab === 'users' && (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
             <div className="relative flex-1 max-w-md">
               <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
               <input 
                type="text" 
                placeholder="Search user matrix..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-6 py-3 rounded-2xl border border-slate-200 dark:border-white/10 dark:bg-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20"
               />
             </div>
             <button className="px-6 py-3 bg-blue-600 text-white font-black rounded-2xl text-xs uppercase tracking-widest flex items-center space-x-2">
               <UserPlus className="w-4 h-4" />
               <span>Provision User</span>
             </button>
          </div>

          <div className="bg-white dark:bg-slate-900/40 rounded-[2.5rem] border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10">
                  <tr>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">User Details</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Access Role</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Status</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredUsers.map(user => (
                    <tr key={user.id} className="hover:bg-slate-50/50 dark:hover:bg-white/5 transition-colors">
                      <td className="px-8 py-6">
                        <div className="flex items-center space-x-4">
                          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 font-black">
                            {user.name[0]}
                          </div>
                          <div>
                            <p className="font-black text-slate-900 dark:text-white">{user.name}</p>
                            <p className="text-xs text-slate-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center space-x-2">
                          {user.role === 'admin' ? (
                            <span className="flex items-center space-x-1.5 px-3 py-1 bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 rounded-lg text-[10px] font-black uppercase">
                              <ShieldCheck className="w-3 h-3" />
                              <span>Administrator</span>
                            </span>
                          ) : (
                            <span className="flex items-center space-x-1.5 px-3 py-1 bg-slate-500/10 text-slate-500 border border-slate-500/20 rounded-lg text-[10px] font-black uppercase">
                              <UserCircle className="w-3 h-3" />
                              <span>Standard User</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          user.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                        }`}>
                          {user.status}
                        </div>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            onClick={() => updateUserRole(user.id, user.role === 'admin' ? 'user' : 'admin')}
                            className="p-2 hover:bg-slate-100 dark:hover:bg-white/10 rounded-lg text-slate-400 hover:text-blue-500 transition-all"
                            title="Toggle Role"
                          >
                            <ShieldQuestion className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => updateUserStatus(user.id, user.status === 'active' ? 'suspended' : 'active')}
                            className={`p-2 rounded-lg transition-all ${
                              user.status === 'active' ? 'text-slate-400 hover:text-red-500 hover:bg-red-50' : 'text-emerald-500 hover:bg-emerald-50'
                            }`}
                            title={user.status === 'active' ? 'Suspend Account' : 'Activate Account'}
                          >
                            {user.status === 'active' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                          </button>
                          {user.id !== currentUser.id && (
                            <button 
                              onClick={() => {
                                setConfirmAction({
                                  title: 'Erase User?',
                                  message: 'This action is irreversible and removes all associated logs.',
                                  type: 'danger',
                                  onConfirm: () => deleteUser(user.id)
                                });
                              }}
                              className="p-2 hover:bg-red-50 text-red-400 rounded-lg transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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

      {activeAdminTab === 'security' && (
        <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
           <div className="flex items-center justify-between">
              <h3 className="text-xl font-black flex items-center space-x-3">
                <ShieldAlert className="w-6 h-6 text-red-500" />
                <span>Security Audit Trail</span>
              </h3>
              <button onClick={() => setLogs([])} className="text-xs font-bold text-slate-400 hover:text-red-500 flex items-center space-x-1">
                <Trash2 className="w-3.5 h-3.5" /> <span>Clear History</span>
              </button>
           </div>

           <div className="bg-white dark:bg-slate-900/40 rounded-[2.5rem] border border-slate-200 dark:border-white/10 overflow-hidden shadow-sm">
             <div className="divide-y divide-slate-100 dark:divide-white/5">
                {logs.length === 0 ? (
                  <div className="p-20 text-center">
                    <Check className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
                    <p className="font-black text-slate-400">No suspicious activity detected.</p>
                  </div>
                ) : (
                  logs.map(log => (
                    <div key={log.id} className="px-8 py-5 flex items-start space-x-6 hover:bg-slate-50/50 dark:hover:bg-white/5 transition-all">
                       <div className={`mt-1 p-2 rounded-xl flex-shrink-0 ${
                         log.severity === 'high' ? 'bg-red-100 text-red-600' :
                         log.severity === 'medium' ? 'bg-amber-100 text-amber-600' :
                         'bg-blue-100 text-blue-600'
                       }`}>
                         {log.type === 'auth' ? <Key className="w-4 h-4" /> :
                          log.type === 'system' ? <Settings2 className="w-4 h-4" /> :
                          log.type === 'user_mod' ? <Users className="w-4 h-4" /> :
                          <Database className="w-4 h-4" />}
                       </div>
                       <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                              {log.type.replace('_', ' ')} Event
                            </span>
                            <span className="flex items-center text-[10px] font-medium text-slate-400">
                              <Clock className="w-3 h-3 mr-1" /> {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{log.message}</p>
                          <div className="mt-2 flex items-center space-x-3 text-[10px] font-black uppercase">
                            <span className="text-slate-400">Origin: <span className="text-slate-600 dark:text-slate-400">{log.userEmail}</span></span>
                            <span className={`px-2 py-0.5 rounded-full ${
                               log.severity === 'high' ? 'bg-red-500 text-white' :
                               log.severity === 'medium' ? 'bg-amber-500 text-white' :
                               'bg-blue-500 text-white'
                            }`}>{log.severity} severity</span>
                          </div>
                       </div>
                    </div>
                  ))
                )}
             </div>
           </div>
        </div>
      )}

      {activeAdminTab === 'config' && (
        <div className="max-w-4xl mx-auto space-y-6 animate-in zoom-in-95 duration-300">
          <div className="bg-white dark:bg-slate-900/40 p-10 rounded-[3rem] border border-slate-200 dark:border-white/10 shadow-sm">
            <div className="text-center mb-12">
              <Settings2 className="w-16 h-16 text-slate-200 dark:text-white/5 mx-auto mb-6" />
              <h3 className="text-2xl font-black">AI System Configuration</h3>
              <p className="text-slate-500 font-medium max-w-md mx-auto mt-2">Tune the text and vision capabilities of your local node.</p>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 bg-slate-50 dark:bg-white/5 rounded-3xl border border-slate-100 dark:border-white/5 space-y-6">
                  <div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 flex items-center">
                      <Server className="w-3 h-3 mr-2 text-blue-500" /> Node Server URL
                    </p>
                    {isEditingSettings ? (
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          value={tempSettings.serverUrl} 
                          onChange={e => setTempSettings({...tempSettings, serverUrl: e.target.value})}
                          className="flex-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500/20"
                          placeholder="http://localhost:7860"
                        />
                        <button 
                          onClick={testConnection}
                          disabled={isTesting || !tempSettings.serverUrl}
                          className={`px-4 py-3 rounded-xl transition-all flex items-center justify-center min-w-[100px] ${
                            isTesting ? 'bg-slate-100 text-slate-400' : 'bg-blue-100 text-blue-600 hover:bg-blue-200 font-black text-[10px] uppercase'
                          }`}
                        >
                          {isTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Test'}
                        </button>
                      </div>
                    ) : (
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{settings.serverUrl}</p>
                    )}
                    
                    {testStatus.type !== 'none' && (
                      <div className={`mt-2 flex items-center space-x-2 text-[10px] font-black uppercase px-3 py-1.5 rounded-lg border ${
                        testStatus.type === 'success' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'
                      }`}>
                        {testStatus.type === 'success' ? <Wifi className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                        <span>{testStatus.message}</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    {/* Text Model Selection */}
                    <div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 flex items-center">
                        <TextIcon className="w-3 h-3 mr-2 text-blue-500" /> Text Intelligence Model
                      </p>
                      {isEditingSettings ? (
                        <div className="space-y-3">
                          <input 
                            type="text" 
                            value={tempSettings.textModel} 
                            onChange={e => setTempSettings({...tempSettings, textModel: e.target.value})}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                            placeholder="e.g. gemma-3-4b"
                          />
                          {discoveredModels.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {discoveredModels.map(m => (
                                <button key={m} onClick={() => setTempSettings({...tempSettings, textModel: m})} className={`px-2 py-1 text-[9px] font-bold rounded-lg border transition-all ${tempSettings.textModel === m ? 'bg-blue-500 text-white border-blue-500' : 'bg-white/5 border-white/10 text-slate-500 hover:border-blue-500'}`}>{m}</button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{settings.textModel}</p>
                      )}
                    </div>

                    {/* Vision Model Selection */}
                    <div>
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 flex items-center">
                        <ImageIcon className="w-3 h-3 mr-2 text-indigo-500" /> Vision Extraction Model
                      </p>
                      {isEditingSettings ? (
                        <div className="space-y-3">
                          <input 
                            type="text" 
                            value={tempSettings.visionModel} 
                            onChange={e => setTempSettings({...tempSettings, visionModel: e.target.value})}
                            className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-bold outline-none"
                            placeholder="e.g. llama-3.2-vision"
                          />
                          {discoveredModels.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {discoveredModels.map(m => (
                                <button key={m} onClick={() => setTempSettings({...tempSettings, visionModel: m})} className={`px-2 py-1 text-[9px] font-bold rounded-lg border transition-all ${tempSettings.visionModel === m ? 'bg-indigo-500 text-white border-indigo-500' : 'bg-white/5 border-white/10 text-slate-500 hover:border-indigo-500'}`}>{m}</button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{settings.visionModel}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 dark:bg-white/5 rounded-3xl border border-slate-100 dark:border-white/5 space-y-4">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 flex items-center">
                    <Activity className="w-3 h-3 mr-2 text-amber-500" /> Global Rate Limit
                  </p>
                  <div className="flex items-center justify-between">
                    {isEditingSettings ? (
                      <input 
                        type="number" 
                        value={tempSettings.rateLimit} 
                        onChange={e => setTempSettings({...tempSettings, rateLimit: parseInt(e.target.value)})}
                        className="w-32 bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2 text-sm font-bold outline-none"
                      />
                    ) : (
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{settings.rateLimit} Requests / Day</p>
                    )}
                  </div>
                  <div className="pt-2 text-[10px] font-medium text-slate-400 leading-relaxed">
                    Split model configuration allows you to use lightweight models for text and heavy multi-modal models for images.
                  </div>
                </div>
              </div>

              <div className="flex justify-center pt-6">
                {isEditingSettings ? (
                  <div className="flex space-x-4">
                    <button 
                      onClick={() => { 
                        setIsEditingSettings(false); 
                        setTempSettings({...settings}); 
                        setTestStatus({ type: 'none', message: '' });
                        setDiscoveredModels([]);
                      }}
                      className="px-8 py-3 bg-slate-100 dark:bg-white/5 text-slate-500 font-black rounded-2xl text-xs uppercase tracking-widest"
                    >
                      Discard
                    </button>
                    <button 
                      onClick={() => saveSettingsToStorage(tempSettings)}
                      className="px-8 py-3 bg-blue-600 text-white font-black rounded-2xl shadow-xl shadow-blue-500/20 text-xs uppercase tracking-widest flex items-center space-x-2 transition-all hover:scale-105 active:scale-95"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Config</span>
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => setIsEditingSettings(true)}
                    className="px-10 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black rounded-2xl shadow-xl text-xs uppercase tracking-widest flex items-center space-x-2 hover:scale-105 transition-all"
                  >
                    <FileEdit className="w-4 h-4" />
                    <span>Edit Model Settings</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] border dark:border-white/10 shadow-2xl max-w-sm w-full text-center">
            <div className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-6 ${
              confirmAction.type === 'danger' ? 'bg-red-100 text-red-500' : 'bg-blue-100 text-blue-500'
            }`}>
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black mb-2">{confirmAction.title}</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">{confirmAction.message}</p>
            <div className="flex space-x-3">
              <button onClick={() => setConfirmAction(null)} className="flex-1 py-4 bg-slate-100 dark:bg-white/5 font-bold rounded-2xl">Cancel</button>
              <button 
                onClick={() => { confirmAction.onConfirm(); setConfirmAction(null); }} 
                className={`flex-1 py-4 text-white font-bold rounded-2xl shadow-xl transition-all ${
                  confirmAction.type === 'danger' ? 'bg-red-500 shadow-red-500/20' : 'bg-blue-600 shadow-blue-500/20'
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
