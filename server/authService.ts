import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export type ControllerRole =
  | 'GAME_MASTER'
  | 'CO_HOST'
  | 'MODERATOR'
  | 'STAGE_CONTROL';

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
  email: string;
  name: string;
  password: string;
  role: ControllerRole;
  permissions?: string[];
  active?: boolean;
}

export interface StaffUpdateInput {
  name?: string;
  email?: string;
  password?: string;
  role?: ControllerRole;
  permissions?: string[];
  active?: boolean;
}

interface StoredStaffRecord extends ControllerUser {
  passwordHash: string;
}

interface StaffStoreData {
  version: number;
  users: StoredStaffRecord[];
}

interface TokenPayload {
  sub: string;
  email: string;
  role: ControllerRole;
  iat: number;
  exp: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'staffStore.json');

const AUTH_SECRET =
  process.env.AUTH_SECRET || 'game-arena-gm-secret-2026';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const PRIMARY_GM_ID = 'gm-dencapvision';
const PRIMARY_GM_EMAIL = 'dencapvision@gmail.com';
const PRIMARY_GM_NAME = 'ครูเด่น (Game Master)';
const PRIMARY_GM_PASSWORD_DEFAULT = 'den2235919';

const VALID_ROLES: ReadonlySet<ControllerRole> = new Set([
  'GAME_MASTER',
  'CO_HOST',
  'MODERATOR',
  'STAGE_CONTROL',
]);

const DEFAULT_PERMISSIONS: Record<ControllerRole, string[]> = {
  GAME_MASTER: ['all'],
  CO_HOST: ['room:control', 'questions:edit', 'bots:manage', 'ai:report'],
  MODERATOR: ['room:control', 'players:moderate'],
  STAGE_CONTROL: ['stage:control', 'room:view'],
};

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

function fromBase64Url(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

function signToken(user: ControllerUser): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const headerB64 = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(signingInput)
    .digest();
  return `${signingInput}.${toBase64Url(signature)}`;
}

function sanitizeUser(record: StoredStaffRecord): ControllerUser {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    permissions: [...record.permissions],
    active: record.active,
    createdAt: record.createdAt,
  };
}

function createPrimaryGmRecord(): StoredStaffRecord {
  return {
    id: PRIMARY_GM_ID,
    email: PRIMARY_GM_EMAIL,
    name: PRIMARY_GM_NAME,
    role: 'GAME_MASTER',
    permissions: ['all'],
    active: true,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(PRIMARY_GM_PASSWORD_DEFAULT),
  };
}

function ensureStoreExists(): StaffStoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(STORE_PATH)) {
    const initial: StaffStoreData = {
      version: 1,
      users: [createPrimaryGmRecord()],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StaffStoreData>;
    const users = Array.isArray(parsed.users) ? parsed.users : [];
    const hasPrimaryGm = users.some(
      (u) =>
        u.id === PRIMARY_GM_ID ||
        u.email?.toLowerCase() === PRIMARY_GM_EMAIL.toLowerCase()
    );

    if (!hasPrimaryGm) {
      users.unshift(createPrimaryGmRecord());
      const repaired: StaffStoreData = { version: 1, users };
      saveStore(repaired);
      return repaired;
    }

    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      users,
    };
  } catch {
    const fallback: StaffStoreData = {
      version: 1,
      users: [createPrimaryGmRecord()],
    };
    saveStore(fallback);
    return fallback;
  }
}

function saveStore(data: StaffStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isValidRole(role: unknown): role is ControllerRole {
  return typeof role === 'string' && VALID_ROLES.has(role as ControllerRole);
}

export function login(
  email: string,
  password: string
): { token: string; user: ControllerUser } | null {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return null;
  }
  const normalized = normalizeEmail(email);
  if (!normalized || !password) {
    return null;
  }

  const store = ensureStoreExists();
  const record = store.users.find(
    (u) => normalizeEmail(u.email) === normalized
  );
  if (!record || !record.active) {
    return null;
  }

  if (!verifyPassword(password, record.passwordHash)) {
    return null;
  }

  const user = sanitizeUser(record);
  const token = signToken(user);
  return { token, user };
}

export function verifyToken(token: string): ControllerUser | null {
  if (typeof token !== 'string' || !token.trim()) {
    return null;
  }

  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) {
    return null;
  }

  try {
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = crypto
      .createHmac('sha256', AUTH_SECRET)
      .update(signingInput)
      .digest();
    const actualSig = fromBase64Url(sigB64);

    if (expectedSig.length !== actualSig.length) {
      return null;
    }
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) {
      return null;
    }

    const payload = JSON.parse(
      fromBase64Url(payloadB64).toString('utf8')
    ) as Partial<TokenPayload>;

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      return null;
    }

    const store = ensureStoreExists();
    const record = store.users.find((u) => u.id === payload.sub);
    if (!record || !record.active) {
      return null;
    }

    return sanitizeUser(record);
  } catch {
    return null;
  }
}

export function listStaff(): ControllerUser[] {
  const store = ensureStoreExists();
  return store.users.map(sanitizeUser);
}

export function createStaff(input: StaffCreateInput): ControllerUser {
  const email = typeof input?.email === 'string' ? normalizeEmail(input.email) : '';
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  const role = input?.role;

  if (!email || !email.includes('@')) {
    throw new Error('กรุณาระบุอีเมลที่ถูกต้อง');
  }
  if (!name) {
    throw new Error('กรุณาระบุชื่อผู้ควบคุม');
  }
  if (password.length < 4) {
    throw new Error('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
  }
  if (!isValidRole(role)) {
    throw new Error('บทบาทผู้ควบคุมไม่ถูกต้อง');
  }

  const store = ensureStoreExists();
  if (store.users.some((u) => normalizeEmail(u.email) === email)) {
    throw new Error('อีเมลนี้ถูกใช้งานในระบบแล้ว');
  }

  const permissions =
    Array.isArray(input.permissions) && input.permissions.length > 0
      ? input.permissions.map(String)
      : [...DEFAULT_PERMISSIONS[role]];

  const newRecord: StoredStaffRecord = {
    id: `staff-${crypto.randomUUID().slice(0, 8)}`,
    email,
    name,
    role,
    permissions,
    active: input.active ?? true,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(password),
  };

  store.users.push(newRecord);
  saveStore(store);
  return sanitizeUser(newRecord);
}

export function updateStaff(
  id: string,
  input: StaffUpdateInput
): ControllerUser | null {
  const store = ensureStoreExists();
  const index = store.users.findIndex((u) => u.id === id);
  if (index === -1) {
    return null;
  }

  const current = store.users[index];
  const isPrimaryGm = current.id === PRIMARY_GM_ID;

  let nextEmail = current.email;
  if (typeof input.email === 'string') {
    const normalized = normalizeEmail(input.email);
    if (!normalized || !normalized.includes('@')) {
      throw new Error('กรุณาระบุอีเมลที่ถูกต้อง');
    }
    if (
      normalized !== normalizeEmail(current.email) &&
      store.users.some((u) => u.id !== id && normalizeEmail(u.email) === normalized)
    ) {
      throw new Error('อีเมลนี้ถูกใช้งานในระบบแล้ว');
    }
    nextEmail = normalized;
  }

  const nextName =
    typeof input.name === 'string' && input.name.trim()
      ? input.name.trim()
      : current.name;

  let nextRole = current.role;
  if (input.role !== undefined) {
    if (!isValidRole(input.role)) {
      throw new Error('บทบาทผู้ควบคุมไม่ถูกต้อง');
    }
    if (isPrimaryGm && input.role !== 'GAME_MASTER') {
      throw new Error('ไม่สามารถเปลี่ยนบทบาทของ Game Master หลักได้');
    }
    nextRole = input.role;
  }

  let nextActive = current.active;
  if (typeof input.active === 'boolean') {
    if (isPrimaryGm && !input.active) {
      throw new Error('ไม่สามารถระงับบัญชี Game Master หลักได้');
    }
    nextActive = input.active;
  }

  let nextPasswordHash = current.passwordHash;
  if (typeof input.password === 'string' && input.password.length > 0) {
    if (input.password.length < 4) {
      throw new Error('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
    }
    nextPasswordHash = hashPassword(input.password);
  }

  const nextPermissions = Array.isArray(input.permissions)
    ? input.permissions.map(String)
    : input.role !== undefined && input.role !== current.role
      ? [...DEFAULT_PERMISSIONS[nextRole]]
      : current.permissions;

  const updated: StoredStaffRecord = {
    ...current,
    email: nextEmail,
    name: nextName,
    role: nextRole,
    permissions: nextPermissions,
    active: nextActive,
    passwordHash: nextPasswordHash,
  };

  store.users[index] = updated;
  saveStore(store);
  return sanitizeUser(updated);
}

export function deleteStaff(id: string): boolean {
  if (id === PRIMARY_GM_ID) {
    throw new Error('ไม่สามารถลบบัญชี Game Master หลักได้');
  }

  const store = ensureStoreExists();
  const index = store.users.findIndex((u) => u.id === id);
  if (index === -1) {
    return false;
  }

  store.users.splice(index, 1);
  saveStore(store);
  return true;
}
