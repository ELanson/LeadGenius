
export interface UserPermissions {
  canScrape: boolean;
  canScan: boolean;
  canExport: boolean;
  canEditLeads: boolean;
  isAdminPanel: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  password?: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  createdAt: string;
  lastLoginAt: string;
  permissions: UserPermissions;
  preferences: UserPreferences;
  needsPasswordChange?: boolean; // New flag for forced password resets
}

export interface UserPreferences {
  businessNiche: string;
  targetLocation: string;
  searchIntensity: 'focused' | 'broad';
  industries: string[];
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  source: 'web' | 'card';
  extractedAt: string;
  industry: string;
  notes?: string;
  avatarUrl?: string;
}

export interface ExtractionStats {
  totalLeads: number;
  webLeads: number;
  cardLeads: number;
  recentActivity: string;
}
