
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Search, Camera, LayoutDashboard, Settings, LogOut, Sparkles, Menu, X, Plus, 
  ArrowRight, Briefcase, Tag, Hash, GripVertical, Info, Trash2, RotateCcw, 
  CopyCheck, Loader2, User as UserIcon, Lock, Eye, EyeOff, AlertCircle, 
  UploadCloud, Filter, ShieldCheck, Users, BarChart3, Activity, ShieldAlert, 
  Sun, Moon, Globe, KeyRound, Shield, Terminal, Loader, AlertTriangle, FileText,
  Download
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import * as XLSX from 'xlsx';
import { Lead, ExtractionStats, User as UserType, UserPreferences, UserPermissions } from './types';
import { StatCards } from './components/StatCards';
import { LeadTable } from './components/LeadTable';
import { DuplicateReviewModal } from './components/DuplicateReviewModal';
import { CameraCapture } from './components/CameraCapture';
import { AdminPanel } from './components/AdminPanel';
import { scrapeWebLeads, extractFromImage } from './services/geminiService';

// Setup PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.0.379/build/pdf.worker.mjs';

export type SortKey = 'name' | 'email' | 'phone' | 'extractedAt' | 'industry';
export type SortDirection = 'asc' | 'desc';

interface SortConfig {
  key: SortKey;
  direction: SortDirection;
}

const DEFAULT_PERMISSIONS: UserPermissions = {
  canScrape: true,
  canScan: true,
  canExport: true,
  canEditLeads: true,
  isAdminPanel: false
};

const ADMIN_PERMISSIONS: UserPermissions = {
  canScrape: true,
  canScan: true,
  canExport: true,
  canEditLeads: true,
  isAdminPanel: true
};

const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === null ? true : saved === 'dark';
  });
  
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoginView, setIsLoginView] = useState(true);
  const [isForgotPassView, setIsForgotPassView] = useState(false);
  const [isAdminLoginView, setIsAdminLoginView] = useState(false);

  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passChangeError, setPassChangeError] = useState<string | null>(null);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [allUsers, setAllUsers] = useState<UserType[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<'dashboard' | 'scrape' | 'scan' | 'settings' | 'admin'>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeStatus, setScrapeStatus] = useState('');
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState({ current: 0, total: 0 });

  const [searchQuery, setSearchQuery] = useState('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [newIndustryInput, setNewIndustryInput] = useState('');

  const [pendingReview, setPendingReview] = useState<{ newLead: Lead, existingLead: Lead }[]>([]);
  const [showReviewModal, setShowReviewModal] = useState(false);

  const [tableFilter, setTableFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'web' | 'card'>('all');
  const [industryFilter, setIndustryFilter] = useState<string>('all');
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'extractedAt', direction: 'desc' });

  const [prefs, setPrefs] = useState<UserPreferences>({
    businessNiche: '',
    targetLocation: '',
    searchIntensity: 'broad',
    industries: ['Tech', 'Medical', 'Agriculture', 'Finance', 'Real Estate']
  });

  useEffect(() => {
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    let users = JSON.parse(localStorage.getItem('registered_users') || '[]');
    
    if (users.length === 0) {
      const masterAdmin: UserType = {
        id: 'master-admin-001',
        email: 'admin@leadgenius.ai',
        password: 'AdminPassword123!',
        name: 'System Root',
        role: 'admin',
        status: 'active',
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        permissions: ADMIN_PERMISSIONS,
        preferences: { 
          businessNiche: 'Global Search', targetLocation: 'Worldwide', searchIntensity: 'broad', 
          industries: ['Enterprise', 'SaaS', 'Security'] 
        }
      };
      users = [masterAdmin];
      localStorage.setItem('registered_users', JSON.stringify(users));
    }
    
    setAllUsers(users);

    const savedUser = localStorage.getItem('active_user');
    if (savedUser) {
      const user = JSON.parse(savedUser);
      const masterUser = users.find((u: UserType) => u.id === user.id);
      
      if (masterUser) {
        if (masterUser.status === 'suspended') {
          handleLogout();
          setAuthError("This account has been suspended.");
        } else {
          setCurrentUser(masterUser);
          setPrefs(masterUser.preferences || prefs);
          if (masterUser.needsPasswordChange) {
            setIsChangingPassword(true);
          }
        }
      }
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      const savedLeads = localStorage.getItem(`leads_db_${currentUser.email}`);
      setLeads(savedLeads ? JSON.parse(savedLeads) : []);
      setSelectedIds(new Set());
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(`leads_db_${currentUser.email}`, JSON.stringify(leads));
    }
  }, [leads, currentUser]);

  const handleLogout = () => {
    localStorage.removeItem('active_user');
    setCurrentUser(null);
    setLeads([]);
    setActiveTab('dashboard');
    setIsMobileMenuOpen(false);
    setIsChangingPassword(false);
    setIsAdminLoginView(false);
    setIsLoginView(true);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!authEmail || !authPassword) return;
    
    const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
    const existingUser = users.find((u: UserType) => u.email.toLowerCase() === authEmail.toLowerCase());
    
    if (isLoginView || isAdminLoginView) {
      if (!existingUser) {
        setAuthError("No account found with this email.");
        return;
      }
      if (existingUser.password !== authPassword) {
        setAuthError("Incorrect password.");
        return;
      }
      if (isAdminLoginView && existingUser.role !== 'admin') {
        setAuthError("Access Denied: Admin credentials required.");
        return;
      }
      if (existingUser.status === 'suspended') {
        setAuthError("This account is suspended.");
        return;
      }
      
      const updatedUser = { ...existingUser, lastLoginAt: new Date().toISOString() };
      localStorage.setItem('active_user', JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);
      setAllUsers(users.map((u: UserType) => u.id === existingUser.id ? updatedUser : u));
      setPrefs(updatedUser.preferences);
      localStorage.setItem('registered_users', JSON.stringify(users.map((u: UserType) => u.id === existingUser.id ? updatedUser : u)));
      
      if (updatedUser.needsPasswordChange) {
        setIsChangingPassword(true);
      }
    } else {
      if (existingUser) {
        setAuthError("Account already exists.");
        return;
      }
      
      const newUser: UserType = { 
        id: crypto.randomUUID(), 
        email: authEmail, 
        password: authPassword,
        name: authName || authEmail.split('@')[0],
        role: 'user',
        status: 'active',
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        permissions: DEFAULT_PERMISSIONS,
        preferences: { 
          businessNiche: '', targetLocation: '', searchIntensity: 'broad', 
          industries: ['Tech', 'Medical', 'Finance', 'Real Estate'] 
        },
        needsPasswordChange: false
      };
      
      const updatedUsers = [...users, newUser];
      localStorage.setItem('registered_users', JSON.stringify(updatedUsers));
      localStorage.setItem('active_user', JSON.stringify(newUser));
      setCurrentUser(newUser);
      setAllUsers(updatedUsers);
      setPrefs(newUser.preferences);
    }
  };

  const handlePasswordUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setPassChangeError(null);
    if (newPassword.length < 8) {
      setPassChangeError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPassChangeError("Passwords do not match.");
      return;
    }

    if (currentUser) {
      const updatedUser = { ...currentUser, password: newPassword, needsPasswordChange: false };
      const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
      const updatedUsers = users.map((u: UserType) => u.id === currentUser.id ? updatedUser : u);
      
      localStorage.setItem('registered_users', JSON.stringify(updatedUsers));
      localStorage.setItem('active_user', JSON.stringify(updatedUser));
      setAllUsers(updatedUsers);
      setCurrentUser(updatedUser);
      setIsChangingPassword(false);
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  const updatePreferences = (newPrefs: UserPreferences) => {
    if (!currentUser) return;
    const updatedUser = { ...currentUser, preferences: newPrefs };
    setCurrentUser(updatedUser);
    setPrefs(newPrefs);
    const users = JSON.parse(localStorage.getItem('registered_users') || '[]');
    const updatedUsers = users.map((u: UserType) => u.id === currentUser.id ? updatedUser : u);
    setAllUsers(updatedUsers);
    localStorage.setItem('registered_users', JSON.stringify(updatedUsers));
    localStorage.setItem('active_user', JSON.stringify(updatedUser));
  };

  const addIndustry = (industryToAdd?: string) => {
    const val = (industryToAdd || newIndustryInput).trim();
    if (!val || prefs.industries.includes(val)) {
      setNewIndustryInput(''); 
      return;
    }
    updatePreferences({ ...prefs, industries: [...prefs.industries, val] });
    setNewIndustryInput('');
  };

  const removeIndustry = (industry: string) => {
    updatePreferences({ ...prefs, industries: prefs.industries.filter(i => i !== industry) });
  };

  const findDuplicate = (newLead: Lead, currentLeads: Lead[]) => {
    return currentLeads.find(l => 
      (newLead.email && l.email && newLead.email.toLowerCase() === l.email.toLowerCase()) ||
      (newLead.phone && l.phone && newLead.phone.replace(/\D/g, '') === l.phone.replace(/\D/g, ''))
    );
  };

  const handleIncomingLeads = (newLeads: Lead[]) => {
    const conflicts: { newLead: Lead, existingLead: Lead }[] = [];
    const uniqueLeads: Lead[] = [];

    newLeads.forEach(lead => {
      const existing = findDuplicate(lead, leads);
      if (existing) {
        conflicts.push({ newLead: lead, existingLead: existing });
      } else {
        uniqueLeads.push(lead);
      }
    });

    if (uniqueLeads.length > 0) {
      setLeads(prev => [...uniqueLeads, ...prev]);
    }

    if (conflicts.length > 0) {
      setPendingReview(prev => [...prev, ...conflicts]);
      setShowReviewModal(true);
    }
  };

  const stats: ExtractionStats = {
    totalLeads: leads.length,
    webLeads: leads.filter(l => l.source === 'web').length,
    cardLeads: leads.filter(l => l.source === 'card').length,
    recentActivity: (isScraping || isScanning) ? 'Processing...' : (leads.length > 0 ? 'Active' : 'Idle')
  };

  const filteredAndSortedLeads = useMemo(() => {
    const filtered = leads.filter(lead => {
      const search = tableFilter.toLowerCase();
      const matchesSearch = lead.name.toLowerCase().includes(search) ||
        (lead.email && lead.email.toLowerCase().includes(search)) ||
        (lead.phone && lead.phone.toLowerCase().includes(search));
      return matchesSearch && (sourceFilter === 'all' || lead.source === sourceFilter) && (industryFilter === 'all' || lead.industry === industryFilter);
    });
    return filtered.sort((a, b) => {
      const aValue = (a[sortConfig.key] || '').toString().toLowerCase();
      const bValue = (b[sortConfig.key] || '').toString().toLowerCase();
      return sortConfig.direction === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
    });
  }, [leads, tableFilter, sourceFilter, industryFilter, sortConfig]);

  const handleSort = (key: SortKey) => setSortConfig(prev => ({ key, direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc' }));

  const handleUpdateLead = (id: string, updates: Partial<Lead>) => {
    setLeads(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
  };

  const handleWebScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery || !currentUser?.permissions.canScrape) return;
    setIsScraping(true);
    setScrapeError(null);
    setScrapeStatus(`Querying Local Node for "${searchQuery}"...`);
    
    try {
      const rawLeads = await scrapeWebLeads(searchQuery, prefs);
      if (rawLeads.length > 0) {
        handleIncomingLeads(rawLeads);
        setScrapeStatus(`Success! Found ${rawLeads.length} leads.`);
        setTimeout(() => { 
          setIsScraping(false); 
          setSearchQuery(''); 
          setActiveTab('dashboard'); 
        }, 1500);
      } else {
        setScrapeStatus("No leads found. Model returned empty data.");
        setTimeout(() => setIsScraping(false), 2500);
      }
    } catch (err: any) { 
      setScrapeError(err.message || "Failed to communicate with Local AI server.");
      setIsScraping(false);
    }
  };

  const convertPdfToImage = async (file: File): Promise<{ base64: string, type: string }> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1); 
    
    const viewport = page.getViewport({ scale: 2.0 }); 
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) throw new Error("Could not initialize canvas context.");
    
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport, canvas }).promise;
    
    const base64 = canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    return { base64, type: 'image/jpeg' };
  };

  const processFiles = async (files: File[]) => {
    if (!files?.length || !currentUser?.permissions.canScan) return;
    
    setIsScanning(true);
    setScanError(null);
    setScanProgress({ current: 0, total: files.length });
    
    const extractedLeads: Lead[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setScanProgress(prev => ({ ...prev, current: i + 1 }));
      setScanStatus(`Processing Item ${i + 1} of ${files.length}...`);
      
      try {
        let b64Data: string;
        let mimeType: string;

        if (file.type === 'application/pdf') {
          setScanStatus(`Converting PDF to Image (Item ${i + 1})...`);
          const converted = await convertPdfToImage(file);
          b64Data = converted.base64;
          mimeType = converted.type;
        } else {
          mimeType = file.type;
          const reader = new FileReader();
          b64Data = await new Promise((res, rej) => {
            reader.onload = () => res((reader.result as string).split(',')[1]);
            reader.onerror = () => rej(new Error("Failed to read image file."));
            reader.readAsDataURL(file);
          });
        }
        
        const lead = await extractFromImage(b64Data, mimeType, prefs);
        if (lead) extractedLeads.push(lead);
      } catch (err: any) {
        setScanError(`Error on item ${i + 1}: ${err.message}`);
        break; 
      }
    }

    if (extractedLeads.length > 0) {
      handleIncomingLeads(extractedLeads);
      setScanStatus(`Complete! Extracted ${extractedLeads.length} leads.`);
      setTimeout(() => { 
        setIsScanning(false); 
        setActiveTab('dashboard'); 
        setIsCameraActive(false);
      }, 1500);
    } else if (!scanError) {
      setIsScanning(false);
      setScanStatus("No lead data could be extracted.");
    }
  };

  const handleResolveConflict = (id: string, action: 'skip' | 'update' | 'add_new', updatedData?: Partial<Lead>) => {
    const conflict = pendingReview.find(c => c.newLead.id === id);
    if (conflict) {
      if (action === 'update' && updatedData) {
        setLeads(prev => prev.map(l => l.id === conflict.existingLead.id ? { ...l, ...updatedData } : l));
      } else if (action === 'add_new') {
        setLeads(prev => [conflict.newLead, ...prev]);
      }
    }
    
    setPendingReview(prev => {
      const next = prev.filter(c => c.newLead.id !== id);
      if (next.length === 0) setShowReviewModal(false);
      return next;
    });
  };

  const handleExportToExcel = () => {
    if (!currentUser?.permissions.canExport || leads.length === 0) return;
    
    // Export either selected leads or all filtered leads
    const dataToExport = selectedIds.size > 0 
      ? leads.filter(l => selectedIds.has(l.id))
      : filteredAndSortedLeads;

    const worksheetData = dataToExport.map(lead => ({
      Name: lead.name,
      Email: lead.email,
      Phone: lead.phone,
      Address: lead.address,
      Website: lead.website,
      Industry: lead.industry,
      Source: lead.source,
      ExtractedAt: new Date(lead.extractedAt).toLocaleString(),
      Notes: lead.notes || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(worksheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");
    
    // Generate filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    XLSX.writeFile(workbook, `LeadGenius_Export_${timestamp}.xlsx`);
  };

  if (!currentUser) {
    const isSpecialLogin = isAdminLoginView || isForgotPassView;
    return (
      <div className={`min-h-screen ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} flex items-center justify-center p-6 transition-colors duration-500`}>
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
          <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-600/10 blur-[120px] rounded-full animate-pulse" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-indigo-600/10 blur-[120px] rounded-full animate-pulse" />
          {isAdminLoginView && <div className="absolute inset-0 bg-red-600/5 animate-pulse" />}
        </div>

        <div className={`max-w-md w-full backdrop-blur-3xl p-10 rounded-[3rem] border shadow-2xl animate-in zoom-in-95 duration-700 relative z-10 transition-all ${
          isAdminLoginView 
          ? 'bg-slate-950/80 border-red-500/30' 
          : darkMode ? 'bg-slate-900/40 border-white/10' : 'bg-white/70 border-slate-200'
        }`}>
          <div className="text-center mb-10">
            <div className={`w-20 h-20 rounded-[1.5rem] flex items-center justify-center mx-auto mb-6 shadow-2xl transition-all transform -rotate-3 hover:rotate-0 ${
              isAdminLoginView 
              ? 'bg-red-600 shadow-red-600/40' 
              : 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/40'
            }`}>
              {isAdminLoginView ? <Terminal className="w-10 h-10 text-white" /> : <LayoutDashboard className="w-10 h-10 text-white" />}
            </div>
            <h1 className="text-4xl font-black mb-2 tracking-tight">
              {isAdminLoginView ? 'Root Access' : 'LeadGenius'}
            </h1>
            <p className={`${darkMode ? 'text-slate-400' : 'text-slate-500'} font-medium text-sm`}>
              {isAdminLoginView ? 'Secure Command Terminal' : 'Self-Hosted AI Lead Generation.'}
            </p>
          </div>

          {isForgotPassView ? (
            <div className="space-y-6 animate-in slide-in-from-right-4">
              <div className="bg-blue-500/10 border border-blue-500/20 p-6 rounded-2xl text-center">
                <Shield className="w-10 h-10 text-blue-500 mx-auto mb-3" />
                <h3 className="text-lg font-bold mb-1">Recovery Protocol</h3>
                <p className="text-sm text-slate-500 leading-relaxed">For security reasons, password recovery must be initiated by your system administrator.</p>
              </div>
              <p className="text-xs text-center text-slate-400">Please provide your admin with your email address to receive a temporary authentication token.</p>
              <button onClick={() => setIsForgotPassView(false)} className="w-full py-4 bg-slate-100 dark:bg-white/5 font-bold rounded-2xl transition-all flex items-center justify-center space-x-2">
                <ArrowRight className="w-4 h-4 rotate-180" /> <span>Back to Login</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-5">
              {(!isLoginView && !isAdminLoginView) && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase ml-3">Full Name</label>
                  <div className="relative">
                    <UserIcon className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input type="text" required value={authName} onChange={(e) => setAuthName(e.target.value)} className={`w-full rounded-2xl pl-14 pr-5 py-4 outline-none transition-all ${darkMode ? 'bg-white/5 border-white/10 text-white focus:ring-blue-500/20' : 'bg-slate-100 border-slate-200 text-slate-900 focus:ring-blue-500/10'}`} placeholder="John Doe" />
                  </div>
                </div>
              )}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase ml-3">Email Address</label>
                <div className="relative">
                  {isAdminLoginView ? <ShieldAlert className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-red-500" /> : <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />}
                  <input type="email" required value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} className={`w-full rounded-2xl pl-14 pr-5 py-4 outline-none transition-all ${isAdminLoginView ? 'bg-red-500/5 border-red-500/30 text-white' : darkMode ? 'bg-white/5 border-white/10 text-white focus:ring-blue-500/20' : 'bg-slate-100 border-slate-200 text-slate-900 focus:ring-blue-500/10'}`} placeholder={isAdminLoginView ? "admin@leadgenius.ai" : "you@agency.com"} />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center ml-3 mr-1">
                  <label className="text-xs font-bold text-slate-500 uppercase">Password</label>
                  {(isLoginView && !isAdminLoginView) && (
                    <button type="button" onClick={() => setIsForgotPassView(true)} className="text-[10px] font-black uppercase text-blue-500 hover:text-blue-400">Forgot?</button>
                  )}
                </div>
                <div className="relative">
                  <Lock className={`absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 ${isAdminLoginView ? 'text-red-500' : 'text-slate-400'}`} />
                  <input type={showPassword ? 'text' : 'password'} required value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} className={`w-full rounded-2xl pl-14 pr-14 py-4 outline-none transition-all ${isAdminLoginView ? 'bg-red-500/5 border-red-500/30 text-white' : darkMode ? 'bg-white/5 border-white/10 text-white focus:ring-blue-500/20' : 'bg-slate-100 border-slate-200 text-slate-900 focus:ring-blue-500/10'}`} placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-blue-500">
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              {authError && <div className="text-red-500 text-xs font-bold px-3 animate-pulse">{authError}</div>}
              <button className={`w-full font-bold py-5 rounded-[1.25rem] transition-all shadow-xl active:scale-[0.98] flex items-center justify-center space-x-2 ${
                isAdminLoginView 
                ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/30' 
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/30'
              }`}>
                <span>{isAdminLoginView ? 'Authorize Access' : isLoginView ? 'Sign In' : 'Create Account'}</span> <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          )}

          {!isForgotPassView && (
            <div className="mt-8 flex flex-col space-y-4 text-center">
              {!isAdminLoginView && (
                <button onClick={() => { setIsLoginView(!isLoginView); setAuthError(null); }} className="text-slate-500 hover:text-blue-500 transition-colors text-sm font-semibold">
                  {isLoginView ? "New here? Join the platform" : "Already registered? Sign in"}
                </button>
              )}
              
              <button 
                onClick={() => {
                  setIsAdminLoginView(!isAdminLoginView);
                  setIsLoginView(true);
                  setAuthError(null);
                  setAuthEmail('');
                  setAuthPassword('');
                }} 
                className={`text-xs font-black uppercase tracking-widest flex items-center justify-center space-x-2 transition-colors ${
                  isAdminLoginView ? 'text-blue-500 hover:text-blue-400' : 'text-slate-500 hover:text-red-500'
                }`}
              >
                {isAdminLoginView ? (
                  <><LayoutDashboard className="w-3.5 h-3.5" /> <span>Standard User Portal</span></>
                ) : (
                  <><ShieldAlert className="w-3.5 h-3.5" /> <span>Command Center Login</span></>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col lg:flex-row min-h-screen ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} transition-colors duration-500`}>
      
      {isChangingPassword && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xl z-[900] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 p-10 rounded-[3rem] border dark:border-white/10 shadow-2xl animate-in zoom-in-95">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-xl shadow-blue-500/20">
                <KeyRound className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-black">Security Update Required</h2>
              <p className="text-sm text-slate-500 mt-2">Your account requires a security update. Please set a new permanent credential.</p>
            </div>
            <form onSubmit={handlePasswordUpdate} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">New Secure Password</label>
                <input 
                  type="password" 
                  required 
                  value={newPassword} 
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={`w-full px-5 py-4 rounded-2xl border font-bold outline-none transition-all ${darkMode ? 'bg-slate-900 border-white/10 focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-500'}`} 
                  placeholder="At least 8 characters"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Confirm New Password</label>
                <input 
                  type="password" 
                  required 
                  value={confirmNewPassword} 
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className={`w-full px-5 py-4 rounded-2xl border font-bold outline-none transition-all ${darkMode ? 'bg-slate-900 border-white/10 focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-500'}`} 
                  placeholder="Repeat new password"
                />
              </div>
              {passChangeError && <p className="text-red-500 text-xs font-bold px-1">{passChangeError}</p>}
              <button type="submit" className="w-full py-5 bg-blue-600 text-white font-black rounded-3xl shadow-xl shadow-blue-500/20 hover:scale-[1.02] active:scale-95 transition-all">
                Update & Unlock Access
              </button>
            </form>
          </div>
        </div>
      )}

      <header className={`lg:hidden p-4 flex items-center justify-between sticky top-0 z-[60] backdrop-blur-md border-b ${darkMode ? 'bg-slate-900/80 border-white/10' : 'bg-white/80 border-slate-200'}`}>
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white"><LayoutDashboard className="w-5 h-5" /></div>
          <span className="text-lg font-bold tracking-tight">LeadGenius</span>
        </div>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-slate-500"><Menu className="w-6 h-6" /></button>
      </header>

      <aside className={`
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        fixed lg:sticky top-0 left-0 h-screen w-72 backdrop-blur-3xl p-6 z-[70] 
        transition-all duration-500 ease-in-out flex flex-col border-r
        ${darkMode ? 'bg-slate-900/50 border-white/10' : 'bg-white/70 border-slate-200'}
      `}>
        <div className="flex items-center space-x-3 mb-10">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30 text-white">
            <LayoutDashboard className="w-6 h-6" />
          </div>
          <span className="text-xl font-black tracking-tight">LeadGenius</span>
        </div>

        <nav className="space-y-2 flex-1">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { id: 'scrape', icon: Search, label: 'Web Scraper', perm: 'canScrape', busy: isScraping },
            { id: 'scan', icon: Camera, label: 'Card Scanner', perm: 'canScan', busy: isScanning },
            { id: 'settings', icon: Settings, label: 'Preferences' },
          ].map(item => {
            if (item.perm && !currentUser.permissions[item.perm as keyof UserPermissions]) return null;
            const active = activeTab === item.id;
            return (
              <button 
                key={item.id} 
                onClick={() => { setActiveTab(item.id as any); setIsMobileMenuOpen(false); }}
                className={`w-full group flex items-center justify-between px-4 py-3.5 rounded-2xl transition-all duration-300 ${
                  active 
                  ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/20 scale-105' 
                  : `text-slate-500 hover:text-blue-500 ${darkMode ? 'hover:bg-white/5' : 'hover:bg-slate-100'}`
                }`}
              >
                <div className="flex items-center space-x-3">
                  <item.icon className={`w-5 h-5 transition-transform duration-300 ${active ? '' : 'group-hover:scale-110'}`} />
                  <span className="font-bold">{item.label}</span>
                </div>
                {item.busy && <span className="w-2 h-2 bg-white rounded-full animate-ping" />}
              </button>
            );
          })}
        </nav>

        <div className="pt-6 border-t border-slate-200 dark:border-white/10 space-y-4">
          <button 
            onClick={() => setDarkMode(!darkMode)}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl transition-all ${darkMode ? 'bg-white/5 text-amber-400 hover:bg-white/10' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
          >
            <div className="flex items-center space-x-3">
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              <span className="font-bold">{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
            </div>
          </button>

          {currentUser?.permissions.isAdminPanel && (
            <button onClick={() => { setActiveTab('admin'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-black text-xs uppercase tracking-widest ${activeTab === 'admin' ? 'bg-amber-500 text-white' : 'bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-white'} transition-all`}>
              <div className="flex items-center space-x-3"><ShieldCheck className="w-5 h-5" /> <span>Admin Panel</span></div>
            </button>
          )}

          <div className={`flex items-center space-x-3 p-3 rounded-2xl border ${darkMode ? 'bg-white/5 border-white/5' : 'bg-slate-50 border-slate-100'}`}>
            <div className="w-10 h-10 bg-gradient-to-tr from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-black">{currentUser.name[0]}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black truncate">{currentUser.name}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">{currentUser.role}</p>
            </div>
            <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-500 transition-colors"><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
      </aside>

      {isMobileMenuOpen && <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 lg:hidden" onClick={() => setIsMobileMenuOpen(false)} />}

      <main className="flex-1 overflow-y-auto p-6 lg:p-12">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-3xl lg:text-4xl font-black tracking-tight">
              {activeTab === 'dashboard' && 'Lead Universe'}
              {activeTab === 'scrape' && 'Local AI Intelligence'}
              {activeTab === 'scan' && 'Local Vision Extraction'}
              {activeTab === 'settings' && 'Precision Tuning'}
              {activeTab === 'admin' && 'Central Command'}
            </h1>
            <p className="text-slate-500 font-medium mt-1">
              {activeTab === 'dashboard' && `Managing ${leads.length} high-intent records.`}
              {activeTab === 'scrape' && 'Self-hosted business discovery using Local Node.'}
            </p>
          </div>
          {activeTab === 'dashboard' && (
            <div className="flex flex-col sm:flex-row gap-4">
              {currentUser?.permissions.canExport && leads.length > 0 && (
                <button 
                  onClick={handleExportToExcel}
                  className={`flex items-center justify-center space-x-2 px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${darkMode ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-emerald-500 text-white hover:bg-emerald-600'} shadow-lg shadow-emerald-500/20`}
                >
                  <Download className="w-4 h-4" />
                  <span>{selectedIds.size > 0 ? `Export (${selectedIds.size})` : 'Export All'}</span>
                </button>
              )}
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                <input type="text" placeholder="Global search..." value={tableFilter} onChange={(e) => setTableFilter(e.target.value)} className={`pl-12 pr-6 py-3.5 border rounded-2xl text-sm font-bold outline-none transition-all w-full md:w-80 ${darkMode ? 'bg-slate-900 border-white/10 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500/40' : 'bg-white border-slate-200 focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500/20'}`} />
              </div>
            </div>
          )}
        </header>

        {activeTab === 'dashboard' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <StatCards stats={stats} />
            <LeadTable 
              leads={filteredAndSortedLeads} 
              onDelete={(id) => setLeads(leads.filter(l => l.id !== id))} 
              onSort={handleSort}
              onUpdateLead={handleUpdateLead}
              sortConfig={sortConfig}
              selectedIds={selectedIds}
              onToggleSelect={(id) => {
                const n = new Set(selectedIds);
                if (n.has(id)) n.delete(id); else n.add(id);
                setSelectedIds(n);
              }}
              onToggleSelectAll={() => setSelectedIds(selectedIds.size === filteredAndSortedLeads.length ? new Set() : new Set(filteredAndSortedLeads.map(l => l.id)))}
              availableIndustries={prefs.industries}
              onAddGlobalIndustry={addIndustry}
              readOnly={!currentUser.permissions.canEditLeads}
            />
          </div>
        )}

        {activeTab === 'scrape' && (
          <div className="max-w-2xl mx-auto space-y-10 py-12 animate-in zoom-in-95 duration-500">
            <div className={`p-10 rounded-[3rem] border shadow-2xl relative overflow-hidden ${darkMode ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200'}`}>
              {isScraping && <div className="absolute inset-0 z-20 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-6" />
                <p className="text-xl font-black">{scrapeStatus}</p>
              </div>}
              
              {scrapeError && (
                <div className="mb-6 p-6 bg-red-500/10 border border-red-500/20 rounded-3xl animate-in shake duration-500">
                   <div className="flex items-center space-x-3 text-red-500 mb-2">
                     <AlertTriangle className="w-5 h-5" />
                     <h4 className="font-black text-sm uppercase tracking-widest">Inference Error</h4>
                   </div>
                   <p className="text-xs text-red-400 font-medium leading-relaxed">{scrapeError}</p>
                   <button onClick={() => setScrapeError(null)} className="mt-4 px-4 py-1.5 bg-red-500 text-white rounded-lg text-[10px] font-black uppercase tracking-widest">Acknowledge</button>
                </div>
              )}

              <div className="text-center mb-10">
                <div className="w-16 h-16 bg-blue-100 dark:bg-blue-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4 text-blue-600">
                  <Globe className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-black">Local Node Lead Gen</h2>
                <p className="text-slate-500 font-medium">Querying your private LLM infrastructure.</p>
              </div>
              <form onSubmit={handleWebScrape} className="space-y-6">
                <div className="relative">
                  <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-400" />
                  <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="e.g. Design Studios in Nairobi" className={`w-full pl-14 pr-6 py-5 rounded-3xl text-lg font-bold outline-none border transition-all ${darkMode ? 'bg-white/5 border-white/10 focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-500'}`} required />
                </div>
                <button type="submit" disabled={isScraping} className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:scale-[1.02] active:scale-95 text-white font-black py-5 rounded-3xl transition-all shadow-xl shadow-blue-500/20 flex items-center justify-center space-x-3 text-lg">
                  <span>Inference & Structuring</span> <ArrowRight className="w-6 h-6" />
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'scan' && (
          <div className="max-w-4xl mx-auto animate-in zoom-in-95 duration-500">
            {isCameraActive ? (
              <CameraCapture onProcess={processFiles} onCancel={() => setIsCameraActive(false)} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-12">
                <div className={`p-12 rounded-[3rem] border-2 border-dashed flex flex-col items-center text-center group cursor-pointer transition-all hover:bg-blue-500/5 hover:border-blue-500/40 ${darkMode ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-white'}`} onClick={() => document.getElementById('file-upload')?.click()}>
                  <input type="file" id="file-upload" className="hidden" accept="image/*,.pdf" onChange={(e) => e.target.files && processFiles(Array.from(e.target.files))} multiple />
                  <div className="w-20 h-20 bg-blue-100 dark:bg-blue-500/10 rounded-3xl flex items-center justify-center mb-6 transition-transform group-hover:scale-110"><UploadCloud className="w-10 h-10 text-blue-600" /></div>
                  <h3 className="text-xl font-black">Bulk Document Upload</h3>
                  <p className="text-slate-500 text-sm mt-2">Process PDFs & Images via Local Node.</p>
                </div>
                <div className={`p-12 rounded-[3rem] border-2 border-dashed flex flex-col items-center text-center group cursor-pointer transition-all hover:bg-indigo-500/5 hover:border-indigo-500/40 ${darkMode ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-white'}`} onClick={() => setIsCameraActive(true)}>
                  <div className="w-20 h-20 bg-indigo-100 dark:bg-indigo-500/10 rounded-3xl flex items-center justify-center mb-6 transition-transform group-hover:scale-110"><Camera className="w-10 h-10 text-indigo-600" /></div>
                  <h3 className="text-xl font-black">Live Vision Scanner</h3>
                  <p className="text-slate-500 text-sm mt-2">Perfect for mobile & event capturing.</p>
                </div>
              </div>
            )}
            
            {(isScanning || scanError) && (
              <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300">
                {scanError ? (
                  <div className="max-w-md w-full p-10 bg-slate-900 border border-red-500/30 rounded-[3rem] space-y-6">
                    <div className="w-16 h-16 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center justify-center text-red-500 mx-auto">
                      <AlertTriangle className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-black text-white">Extraction Error</h2>
                    <p className="text-sm text-slate-400 leading-relaxed">{scanError}</p>
                    <button onClick={() => { setIsScanning(false); setScanError(null); }} className="w-full py-4 bg-white text-slate-900 font-black rounded-2xl uppercase tracking-widest text-xs">Acknowledge</button>
                  </div>
                ) : (
                  <>
                    <div className="relative mb-8">
                      <div className="w-40 h-40 border-[10px] border-white/10 rounded-full" />
                      <div 
                        className="absolute inset-0 border-[10px] border-blue-500 rounded-full" 
                        style={{ 
                          clipPath: `polygon(50% 50%, 50% 0%, ${50 + 50 * Math.sin(2 * Math.PI * (scanProgress.current / scanProgress.total))}% ${50 - 50 * Math.cos(2 * Math.PI * (scanProgress.current / scanProgress.total))}% )`,
                          transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)'
                        }} 
                      />
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-4xl font-black text-white">{Math.round((scanProgress.current / scanProgress.total) * 100)}%</span>
                        <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest mt-1">{scanProgress.current}/{scanProgress.total}</span>
                      </div>
                    </div>
                    <h2 className="text-3xl font-black text-white mb-3 tracking-tight">{scanStatus}</h2>
                    <div className="flex items-center space-x-2 px-4 py-2 bg-blue-500/20 border border-blue-500/30 rounded-full">
                      <Loader className="w-4 h-4 text-blue-400 animate-spin" />
                      <span className="text-blue-400 font-black uppercase tracking-[0.2em] text-[10px]">Local Inference Active</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-3xl mx-auto space-y-8 py-8 animate-in slide-in-from-bottom-8 duration-500">
             <div className={`rounded-[3rem] border overflow-hidden shadow-2xl ${darkMode ? 'bg-slate-900/50 border-white/10' : 'bg-white border-slate-200'}`}>
                <div className="p-8 border-b dark:border-white/10 bg-slate-50/50 dark:bg-white/5 flex items-center space-x-4">
                  <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20"><Sparkles className="w-6 h-6" /></div>
                  <div><h3 className="text-xl font-black">AI Configuration</h3><p className="text-sm text-slate-500 font-medium">Fine-tune your data extraction engine.</p></div>
                </div>
                <div className="p-8 space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Business Niche</label>
                      <input type="text" value={prefs.businessNiche} onChange={(e) => updatePreferences({...prefs, businessNiche: e.target.value})} placeholder="e.g. Real Estate" className={`w-full px-5 py-4 rounded-2xl border font-bold outline-none transition-all ${darkMode ? 'bg-slate-900 border-white/10 focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-500'}`} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Default Location</label>
                      <input type="text" value={prefs.targetLocation} onChange={(e) => updatePreferences({...prefs, targetLocation: e.target.value})} placeholder="e.g. Worldwide" className={`w-full px-5 py-4 rounded-2xl border font-bold outline-none transition-all ${darkMode ? 'bg-slate-900 border-white/10 focus:border-blue-500' : 'bg-slate-50 border-slate-200 focus:border-blue-500'}`} />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1">Knowledge Categories</label>
                    <div className="flex flex-wrap gap-2">
                      {prefs.industries.map(ind => (
                        <div key={ind} className="px-4 py-2 bg-blue-500/10 text-blue-500 border border-blue-500/20 rounded-xl text-sm font-bold flex items-center space-x-2 group">
                          <span>{ind}</span>
                          <button onClick={() => removeIndustry(ind)} className="opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-4 h-4" /></button>
                        </div>
                      ))}
                      <div className="flex-1 min-w-[200px] relative">
                        <input type="text" value={newIndustryInput} onChange={(e) => setNewIndustryInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && addIndustry()} placeholder="Add tag..." className={`w-full px-4 py-2 rounded-xl border outline-none font-bold text-sm ${darkMode ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200'}`} />
                      </div>
                    </div>
                  </div>
                </div>
             </div>
          </div>
        )}

        {activeTab === 'admin' && currentUser?.permissions.isAdminPanel && (
          <AdminPanel 
            currentUser={currentUser} 
            leads={leads}
            users={allUsers}
            onNavigate={(tab) => setActiveTab(tab as any)} 
            onUserUpdate={(u) => {
              setAllUsers(prev => prev.map(old => old.id === u.id ? u : old));
              if (u.id === currentUser.id) setCurrentUser(u);
            }}
          />
        )}
      </main>

      {showReviewModal && <DuplicateReviewModal conflicts={pendingReview} onResolve={handleResolveConflict} onClose={() => setShowReviewModal(false)} />}
    </div>
  );
};

export default App;
