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

export interface StoredStaffRecord extends ControllerUser {
  passwordHash: string;
}

export interface StaffStoreData {
  version: number;
  users: StoredStaffRecord[];
}

export interface StaffStorageAdapter {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put<T = unknown>(key: string, value: T): Promise<void>;
}

interface TokenPayload {
  sub: string;
  email: string;
  role: ControllerRole;
  iat: number;
  exp: number;
}

const STAFF_STORE_KEY = 'auth:staffStore';
const DEFAULT_AUTH_SECRET = 'game-arena-gm-secret-2026';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100_000;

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

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePbkdf2Bits(
  password: string,
  saltBytes: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

async function hashPassword(password: string): Promise<string> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const derived = await derivePbkdf2Bits(password, saltBytes, PBKDF2_ITERATIONS);
  return `pbkdf2:${bytesToHex(saltBytes)}:${bytesToHex(derived)}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') {
    return false;
  }
  const [, saltHex, expectedHex] = parts;
  const saltBytes = hexToBytes(saltHex);
  const expectedBytes = hexToBytes(expectedHex);
  if (!saltBytes || !expectedBytes) {
    return false;
  }
  const actualBytes = await derivePbkdf2Bits(password, saltBytes, PBKDF2_ITERATIONS);
  return timingSafeEqualBytes(expectedBytes, actualBytes);
}

async function importHmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret || DEFAULT_AUTH_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
}

async function signToken(user: ControllerUser, secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const headerB64 = base64UrlEncode(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payloadB64 = base64UrlEncode(encoder.encode(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;

  const key = await importHmacKey(secret, 'sign');
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isValidRole(role: unknown): role is ControllerRole {
  return typeof role === 'string' && VALID_ROLES.has(role as ControllerRole);
}

async function createPrimaryGmRecord(): Promise<StoredStaffRecord> {
  return {
    id: PRIMARY_GM_ID,
    email: PRIMARY_GM_EMAIL,
    name: PRIMARY_GM_NAME,
    role: 'GAME_MASTER',
    permissions: ['all'],
    active: true,
    createdAt: new Date().toISOString(),
    passwordHash: await hashPassword(PRIMARY_GM_PASSWORD_DEFAULT),
  };
}

async function ensureStoreExists(storage: StaffStorageAdapter): Promise<StaffStoreData> {
  const existing = await storage.get<Partial<StaffStoreData>>(STAFF_STORE_KEY);
  if (!existing || !Array.isArray(existing.users)) {
    const initial: StaffStoreData = {
      version: 1,
      users: [await createPrimaryGmRecord()],
    };
    await storage.put(STAFF_STORE_KEY, initial);
    return initial;
  }

  const users = [...existing.users];
  const hasPrimaryGm = users.some(
    (u) =>
      u.id === PRIMARY_GM_ID ||
      u.email?.toLowerCase() === PRIMARY_GM_EMAIL.toLowerCase()
  );

  if (!hasPrimaryGm) {
    users.unshift(await createPrimaryGmRecord());
    const repaired: StaffStoreData = { version: 1, users };
    await storage.put(STAFF_STORE_KEY, repaired);
    return repaired;
  }

  return {
    version: typeof existing.version === 'number' ? existing.version : 1,
    users,
  };
}

export async function login(
  storage: StaffStorageAdapter,
  email: string,
  password: string,
  secret = DEFAULT_AUTH_SECRET
): Promise<{ token: string; user: ControllerUser } | null> {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return null;
  }
  const normalized = normalizeEmail(email);
  if (!normalized || !password) {
    return null;
  }

  const store = await ensureStoreExists(storage);
  const record = store.users.find((u) => normalizeEmail(u.email) === normalized);
  if (!record || !record.active) {
    return null;
  }

  const valid = await verifyPassword(password, record.passwordHash);
  if (!valid) {
    return null;
  }

  const user = sanitizeUser(record);
  const token = await signToken(user, secret);
  return { token, user };
}

export async function verifyToken(
  storage: StaffStorageAdapter,
  token: string,
  secret = DEFAULT_AUTH_SECRET
): Promise<ControllerUser | null> {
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
    const key = await importHmacKey(secret, 'verify');
    const actualSig = base64UrlDecode(sigB64);
    const isValidSig = await crypto.subtle.verify(
      'HMAC',
      key,
      actualSig,
      encoder.encode(signingInput)
    );
    if (!isValidSig) {
      return null;
    }

    const payload = JSON.parse(
      decoder.decode(base64UrlDecode(payloadB64))
    ) as Partial<TokenPayload>;

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      return null;
    }

    const store = await ensureStoreExists(storage);
    const record = store.users.find((u) => u.id === payload.sub);
    if (!record || !record.active) {
      return null;
    }

    return sanitizeUser(record);
  } catch {
    return null;
  }
}

export async function listStaff(storage: StaffStorageAdapter): Promise<ControllerUser[]> {
  const store = await ensureStoreExists(storage);
  return store.users.map(sanitizeUser);
}

export async function createStaff(
  storage: StaffStorageAdapter,
  input: StaffCreateInput
): Promise<ControllerUser> {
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

  const store = await ensureStoreExists(storage);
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
    passwordHash: await hashPassword(password),
  };

  store.users.push(newRecord);
  await storage.put(STAFF_STORE_KEY, store);
  return sanitizeUser(newRecord);
}

export async function updateStaff(
  storage: StaffStorageAdapter,
  id: string,
  input: StaffUpdateInput
): Promise<ControllerUser | null> {
  const store = await ensureStoreExists(storage);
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
    nextPasswordHash = await hashPassword(input.password);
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
  await storage.put(STAFF_STORE_KEY, store);
  return sanitizeUser(updated);
}

export async function deleteStaff(
  storage: StaffStorageAdapter,
  id: string
): Promise<boolean> {
  if (id === PRIMARY_GM_ID) {
    throw new Error('ไม่สามารถลบบัญชี Game Master หลักได้');
  }

  const store = await ensureStoreExists(storage);
  const index = store.users.findIndex((u) => u.id === id);
  if (index === -1) {
    return false;
  }

  store.users.splice(index, 1);
  await storage.put(STAFF_STORE_KEY, store);
  return true;
}
