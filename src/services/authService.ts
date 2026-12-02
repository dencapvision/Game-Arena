export type ControllerRole = 'GAME_MASTER' | 'CO_HOST' | 'MODERATOR' | 'STAGE_CONTROL';

export interface ControllerUser {
  id: string;
  email: string;
  name: string;
  role: ControllerRole;
  permissions: string[];
  active: boolean;
  createdAt: string;
}

export interface StaffCreateInput {
  name: string;
  email: string;
  password: string;
  role: Exclude<ControllerRole, 'GAME_MASTER'> | ControllerRole;
  permissions?: string[];
}

export interface StaffUpdateInput {
  name?: string;
  email?: string;
  password?: string;
  role?: ControllerRole;
  permissions?: string[];
  active?: boolean;
}

export const AUTH_TOKEN_KEY = 'ga_auth_token';
export const AUTH_USER_KEY = 'ga_auth_user';

export const ROLE_META: Record<
  ControllerRole,
  { label: string; shortLabel: string; description: string; accent: string; defaultPermissions: string[] }
> = {
  GAME_MASTER: {
    label: 'Game Master',
    shortLabel: 'Game Master',
    description: 'สิทธิ์สูงสุด คุมเกม แก้ไขโจทย์ รายงาน AI และจัดการทีมงานทั้งหมด',
    accent: '#FFB703',
    defaultPermissions: ['all'],
  },
  CO_HOST: {
    label: 'Co-Host (ผู้ช่วยดำเนินรายการ)',
    shortLabel: 'Co-Host',
    description: 'คุมจังหวะเกม สลับเฟส แก้ไขโจทย์ และดูรายงานทีม AI',
    accent: '#00E5FF',
    defaultPermissions: ['control_game', 'edit_questions', 'view_report', 'stage_control'],
  },
  MODERATOR: {
    label: 'Moderator (ผู้ดูแลห้อง)',
    shortLabel: 'Moderator',
    description: 'ดูแลผู้เล่น ล็อกห้อง จัดการคะแนน และดูรายงานทีม AI',
    accent: '#06D6A0',
    defaultPermissions: ['control_game', 'moderate_players', 'view_report'],
  },
  STAGE_CONTROL: {
    label: 'Stage Control (คุมจอเวที)',
    shortLabel: 'Stage Control',
    description: 'เปิดและควบคุมหน้าจอ Stage Arena, จับเวลา และเฉลยคำตอบ',
    accent: '#9B5DE5',
    defaultPermissions: ['stage_control', 'control_game'],
  },
};

export function hasControllerPermission(
  user: ControllerUser | null | undefined,
  permission: string
): boolean {
  if (!user) return true; // Fallback when accessed without auth context
  if (!user.active) return false;
  if (user.role === 'GAME_MASTER') return true;
  if (user.permissions.includes('all')) return true;
  return user.permissions.includes(permission);
}

export function getStoredAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): ControllerUser | null {
  try {
    const raw = window.localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ControllerUser;
  } catch {
    return null;
  }
}

function saveAuthSession(token: string, user: ControllerUser): void {
  try {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAuthSession(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

function buildAuthHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  const token = getStoredAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string; message?: string };
    return data.error || data.message || fallback;
  } catch {
    return fallback;
  }
}

export async function loginController(
  email: string,
  password: string
): Promise<{ token: string; user: ControllerUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'));
  }
  const data = (await res.json()) as { token: string; user: ControllerUser };
  if (!data.token || !data.user) {
    throw new Error('ข้อมูลการเข้าสู่ระบบไม่สมบูรณ์');
  }
  saveAuthSession(data.token, data.user);
  return data;
}

export async function fetchCurrentController(): Promise<ControllerUser | null> {
  const token = getStoredAuthToken();
  if (!token) return null;

  try {
    const res = await fetch('/api/auth/me', {
      headers: buildAuthHeaders(),
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        clearAuthSession();
      }
      return null;
    }
    const data = (await res.json()) as { user?: ControllerUser } | ControllerUser;
    const user = 'user' in data && data.user ? data.user : (data as ControllerUser);
    if (!user || !user.id) {
      clearAuthSession();
      return null;
    }
    saveAuthSession(token, user);
    return user;
  } catch {
    return null;
  }
}

export async function logoutController(): Promise<void> {
  const token = getStoredAuthToken();
  clearAuthSession();
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Best-effort server logout
  }
}

export async function listStaff(): Promise<ControllerUser[]> {
  const res = await fetch('/api/staff', {
    headers: buildAuthHeaders(),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'ไม่สามารถโหลดรายชื่อทีมงานได้'));
  }
  const data = (await res.json()) as { staff?: ControllerUser[] } | ControllerUser[];
  if (Array.isArray(data)) return data;
  return Array.isArray(data.staff) ? data.staff : [];
}

export async function createStaff(input: StaffCreateInput): Promise<ControllerUser> {
  const res = await fetch('/api/staff', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'ไม่สามารถเพิ่มทีมงานได้'));
  }
  const data = (await res.json()) as { user?: ControllerUser; staff?: ControllerUser } | ControllerUser;
  if ('user' in data && data.user) return data.user;
  if ('staff' in data && data.staff) return data.staff;
  return data as ControllerUser;
}

export async function updateStaff(id: string, input: StaffUpdateInput): Promise<ControllerUser> {
  const res = await fetch(`/api/staff/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'ไม่สามารถอัปเดตข้อมูลทีมงานได้'));
  }
  const data = (await res.json()) as { user?: ControllerUser; staff?: ControllerUser } | ControllerUser;
  if ('user' in data && data.user) return data.user;
  if ('staff' in data && data.staff) return data.staff;
  return data as ControllerUser;
}

export async function deleteStaff(id: string): Promise<void> {
  const res = await fetch(`/api/staff/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildAuthHeaders(),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'ไม่สามารถลบทีมงานได้'));
  }
}
