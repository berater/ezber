// Uygulama durumu + kalıcılık.
// claude.ai içinde açıldığında: kişiye özel bulut kaydı (db, data/users/<id>/...).
// Başka bir adreste: bu cihazda (localStorage). Her iki durumda da yerel kopya tutulur.
import { useSyncExternalStore } from 'react';

/** 1 = çalışıyorum, 2 = ezberledim, 3 = tekrar gerekiyor */
export type Status = 1 | 2 | 3;

export type Vakit = 'sabah' | 'aksam' | 'namaz' | 'gun';

export interface Zikir {
  id: string;
  name: string;
  arabic?: string;
  target: number;
  vakit: Vakit;
  archived?: boolean;
  created: string;
}

export interface SavedWord {
  id: string; // "2:255:3"
  ar: string;
  tr: string;
  tl: string;
  known?: boolean;
  added: string;
}

export interface Settings {
  lafzRed: boolean;
  fontSize: 's' | 'm' | 'l';
  mode: 'mushaf' | 'meal' | 'kelime' | 'hayrat';
  lastPage: number;
}

export interface State {
  hifz: Record<string, Status>;
  zikirs: Zikir[];
  /** tarih -> zikir id -> [sayı, o günkü hedef] */
  zlog: Record<string, Record<string, [number, number]>>;
  words: SavedWord[];
  settings: Settings;
}

export type SyncMode = 'loading' | 'cloud' | 'local' | 'cloud-offline' | 'needs-login';

const LS_KEY = 'ezber-state-v1';

const DEFAULT_SETTINGS: Settings = { lafzRed: true, fontSize: 'm', mode: 'mushaf', lastPage: 1 };
const empty = (): State => ({ hifz: {}, zikirs: [], zlog: {}, words: [], settings: { ...DEFAULT_SETTINGS } });

let state: State = readLocal() ?? empty();
let syncMode: SyncMode = 'loading';
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getState() {
  return state;
}

export function setState(fn: (s: State) => State) {
  state = fn(state);
  emit();
  scheduleFlush();
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
  );
}

export function useSyncMode(): SyncMode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => syncMode,
  );
}

// ---------- yerel kopya ----------
function readLocal(): State | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return normalize(JSON.parse(raw));
  } catch {
    return null;
  }
}
function writeLocal() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    /* depolama kapalı olabilir */
  }
}

export function normalize(raw: any): State {
  const s = empty();
  if (raw && typeof raw === 'object') {
    if (raw.hifz && typeof raw.hifz === 'object') s.hifz = raw.hifz;
    if (Array.isArray(raw.zikirs)) s.zikirs = raw.zikirs;
    if (raw.zlog && typeof raw.zlog === 'object') s.zlog = raw.zlog;
    if (Array.isArray(raw.words)) s.words = raw.words;
    if (raw.settings && typeof raw.settings === 'object') s.settings = { ...DEFAULT_SETTINGS, ...raw.settings };
  }
  return s;
}

// ---------- bulut dokümanları ----------
// h-002: { v: {"2:255": 2} }   zikirs: { list }   zl-2026-12: { d }   words: { list }   settings: {...}
function toDocs(s: State): Record<string, Record<string, unknown>> {
  const docs: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(s.hifz)) {
    const id = 'h-' + k.split(':')[0].padStart(3, '0');
    ((docs[id] ??= { v: {} }).v as Record<string, Status>)[k] = v;
  }
  for (const [day, v] of Object.entries(s.zlog)) {
    const id = 'zl-' + day.slice(0, 7);
    ((docs[id] ??= { d: {} }).d as Record<string, unknown>)[day] = v;
  }
  docs.zikirs = { list: s.zikirs };
  docs.words = { list: s.words };
  docs.settings = { ...s.settings };
  return docs;
}

function fromDocs(docs: Record<string, Record<string, any>>): State {
  const s = empty();
  for (const [id, body] of Object.entries(docs)) {
    if (id.startsWith('h-')) Object.assign(s.hifz, body.v ?? {});
    else if (id.startsWith('zl-')) Object.assign(s.zlog, body.d ?? {});
    else if (id === 'zikirs') s.zikirs = body.list ?? [];
    else if (id === 'words') s.words = body.list ?? [];
    else if (id === 'settings') s.settings = { ...DEFAULT_SETTINGS, ...body };
  }
  return s;
}

/** Bulut deposu: claude.ai db'si ya da Cloudflare üzerindeki /api/sync */
interface Remote {
  kind: 'claude' | 'server';
  getAll(): Promise<Record<string, Record<string, unknown>>>;
  write(set: Record<string, Record<string, unknown>>, del: string[]): Promise<void>;
}

class AuthError extends Error {}
class NetError extends Error {
  code = 'unavailable';
}

function claudeRemote(col: any): Remote {
  return {
    kind: 'claude',
    async getAll() {
      const snap = await col.get();
      const docs: Record<string, Record<string, unknown>> = {};
      for (const d of snap.docs) if (d.exists) docs[d.id] = d.data();
      return docs;
    },
    async write(set, del) {
      for (const [id, body] of Object.entries(set)) await col.doc(id).set(body);
      for (const id of del) await col.doc(id).delete();
    },
  };
}

const SYNC_KEY = 'ezber-sync-key';

function serverRemote(password: string): Remote {
  const call = async (init?: RequestInit) => {
    let res: Response;
    try {
      res = await fetch('api/sync', {
        ...init,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + password },
        cache: 'no-store',
      });
    } catch {
      throw new NetError('bağlantı yok');
    }
    if (res.status === 401) throw new AuthError('Şifre yanlış.');
    if (!res.ok) throw new NetError('sunucu ' + res.status);
    return res.json();
  };
  return {
    kind: 'server',
    async getAll() {
      return (await call()).docs ?? {};
    },
    async write(set, del) {
      await call({ method: 'PUT', body: JSON.stringify({ set, del }) });
    },
  };
}

let remote: Remote | null = null;
/** buluta en son yazılan (veya buluttan okunan) doküman içerikleri */
const saved = new Map<string, string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;
let dirty = false;

function scheduleFlush(delay = 900) {
  dirty = true;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, delay);
}

async function flush() {
  flushTimer = null;
  writeLocal();
  if (!remote) {
    dirty = false;
    return;
  }
  if (flushing) {
    scheduleFlush(500);
    return;
  }
  flushing = true;
  dirty = false;
  try {
    const docs = toDocs(state);
    const set: Record<string, Record<string, unknown>> = {};
    const del: string[] = [];
    const json: Record<string, string> = {};
    for (const [id, body] of Object.entries(docs)) {
      json[id] = JSON.stringify(body);
      if (saved.get(id) !== json[id]) set[id] = body;
    }
    for (const id of saved.keys()) if (!docs[id]) del.push(id);
    if (Object.keys(set).length || del.length) {
      flag(true);
      await remote.write(set, del);
      for (const id of Object.keys(set)) saved.set(id, json[id]);
      for (const id of del) saved.delete(id);
    }
    if (!dirty) flag(false);
    if (syncMode === 'cloud-offline') setMode('cloud');
  } catch (e: any) {
    console.warn('kayıt hatası', e);
    if (e instanceof AuthError) {
      logout();
    } else if (e?.code === 'unavailable' || e?.code === 'resource_exhausted') {
      setMode('cloud-offline');
      flushing = false;
      scheduleFlush(5000);
      return;
    }
  } finally {
    flushing = false;
  }
}

function setMode(m: SyncMode) {
  syncMode = m;
  emit();
}

function hasData(s: State) {
  return Object.keys(s.hifz).length > 0 || s.zikirs.length > 0 || s.words.length > 0 || Object.keys(s.zlog).length > 0;
}

/** İki durumu birleştirir: çakışmada `a` kazanır, zikir sayılarında büyük olan alınır. */
function merge(a: State, b: State): State {
  const byId = <T extends { id: string }>(x: T[], y: T[]) => [...x, ...y.filter((i) => !x.some((j) => j.id === i.id))];
  const zlog: State['zlog'] = { ...b.zlog };
  for (const [day, log] of Object.entries(a.zlog)) {
    const merged = { ...(zlog[day] ?? {}) };
    for (const [id, v] of Object.entries(log)) if (!merged[id] || merged[id][0] < v[0]) merged[id] = v;
    zlog[day] = merged;
  }
  return { hifz: { ...b.hifz, ...a.hifz }, zikirs: byId(a.zikirs, b.zikirs), words: byId(a.words, b.words), zlog, settings: a.settings };
}

const UNSYNCED = 'ezber-unsynced';
const flag = (on: boolean) => {
  try {
    if (on) localStorage.setItem(UNSYNCED, '1');
    else localStorage.removeItem(UNSYNCED);
  } catch {
    /* depolama kapalı */
  }
};
const hasUnsynced = () => {
  try {
    return localStorage.getItem(UNSYNCED) === '1';
  } catch {
    return false;
  }
};

/**
 * Uzak depoya bağlanır. Uzakta veri yoksa yereldekini taşır.
 * Uzakta veri varsa: bu cihazda kaydedilememiş değişiklik varsa yerel kazanır,
 * ilk girişte ikisi birleşir, aksi halde uzaktaki geçerlidir.
 */
async function connect(r: Remote, firstLogin = false) {
  const docs = await r.getAll();
  remote = r;
  saved.clear();
  for (const [id, body] of Object.entries(docs)) saved.set(id, JSON.stringify(body));
  const local = state;
  if (Object.keys(docs).length) {
    const fromRemote = fromDocs(docs);
    if (hasData(local) && hasUnsynced()) state = merge(local, fromRemote);
    else if (hasData(local) && firstLogin) state = merge(fromRemote, local);
    else state = fromRemote;
    writeLocal();
    emit();
  }
  setMode('cloud');
  scheduleFlush(50);
}

async function pullRemote() {
  if (!remote || dirty || flushing) return;
  const docs = await remote.getAll();
  if (dirty || flushing) return;
  saved.clear();
  for (const [id, body] of Object.entries(docs)) saved.set(id, JSON.stringify(body));
  if (Object.keys(docs).length) {
    state = fromDocs(docs);
    writeLocal();
    emit();
  }
}

let visibilityHooked = false;
function hookVisibility() {
  if (visibilityHooked) return;
  visibilityHooked = true;
  // başka cihazda yapılan değişiklikleri sekmeye dönünce al
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pullRemote().catch(() => {});
  });
}

/** Sunucuda (Cloudflare) senkron açık mı? */
let serverEnabled = false;
export const isServerSyncAvailable = () => serverEnabled;

export async function initPersistence() {
  const claude = window.claude;
  if (claude?.use) {
    await initClaude(claude);
    return;
  }
  try {
    const res = await fetch('api/status', { cache: 'no-store' });
    const info = res.ok && (res.headers.get('content-type') || '').includes('json') ? await res.json() : null;
    serverEnabled = !!info?.enabled;
  } catch {
    serverEnabled = false;
  }
  if (!serverEnabled) {
    setMode('local');
    return;
  }
  let password: string | null = null;
  try {
    password = localStorage.getItem(SYNC_KEY);
  } catch {
    /* depolama kapalı */
  }
  if (!password) {
    setMode('needs-login');
    return;
  }
  try {
    await connect(serverRemote(password));
    hookVisibility();
  } catch (e) {
    if (e instanceof AuthError) logout();
    else setMode('cloud-offline');
  }
}

/** Cloudflare senkron şifresiyle giriş yapar */
export async function login(password: string) {
  const r = serverRemote(password.trim());
  await connect(r, true); // yanlış şifrede AuthError fırlatır
  try {
    localStorage.setItem(SYNC_KEY, password.trim());
  } catch {
    /* depolama kapalı */
  }
  hookVisibility();
}

export function logout() {
  remote = null;
  saved.clear();
  try {
    localStorage.removeItem(SYNC_KEY);
  } catch {
    /* depolama kapalı */
  }
  setMode(serverEnabled ? 'needs-login' : 'local');
}

async function initClaude(claude: NonNullable<Window['claude']>) {
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 12000));
  try {
    const [db, user] = (await Promise.race([
      Promise.all([claude.use('db'), claude.use('user')]),
      timeout.then(() => [null, null]),
    ])) as [any, any];
    const uid = db && user ? await user.id() : null;
    if (!db || !uid) {
      setMode('local');
      return;
    }
    const r = claudeRemote(db.collection('data/users/' + uid));
    const done = await Promise.race([connect(r).then(() => 'ok' as const), timeout.then(() => 'timeout' as const)]);
    if (done === 'timeout') setMode('cloud-offline');
    hookVisibility();
  } catch (e) {
    console.warn('bulut kullanılamıyor', e);
    remote = null;
    setMode('local');
  }
}

/** Yedek: bütün durumu JSON olarak döndürür */
export function exportJson(): string {
  return JSON.stringify({ app: 'ezber', version: 1, exported: new Date().toISOString(), ...state }, null, 1);
}

export function importJson(text: string) {
  const raw = JSON.parse(text);
  if (!raw || raw.app !== 'ezber') throw new Error('Bu dosya bir Ezber yedeği değil.');
  state = normalize(raw);
  emit();
  scheduleFlush(50);
}

// ---------- yardımcılar ----------
export const todayKey = (d = new Date()) => {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};

export function setVerseStatus(keys: string[], status: Status | 0) {
  setState((s) => {
    const hifz = { ...s.hifz };
    for (const k of keys) {
      if (status) hifz[k] = status;
      else delete hifz[k];
    }
    return { ...s, hifz };
  });
}

export function updateSettings(patch: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}

export function bumpZikir(id: string, delta: number, day = todayKey()) {
  setState((s) => {
    const z = s.zikirs.find((x) => x.id === id);
    if (!z) return s;
    const dayLog = { ...(s.zlog[day] ?? {}) };
    const cur = dayLog[id]?.[0] ?? 0;
    dayLog[id] = [Math.max(0, cur + delta), z.target];
    return { ...s, zlog: { ...s.zlog, [day]: dayLog } };
  });
}

export function resetZikir(id: string, day = todayKey()) {
  setState((s) => {
    const dayLog = { ...(s.zlog[day] ?? {}) };
    delete dayLog[id];
    return { ...s, zlog: { ...s.zlog, [day]: dayLog } };
  });
}

export function upsertZikir(z: Zikir) {
  setState((s) => {
    const i = s.zikirs.findIndex((x) => x.id === z.id);
    const zikirs = [...s.zikirs];
    if (i >= 0) zikirs[i] = z;
    else zikirs.push(z);
    return { ...s, zikirs };
  });
}

export function toggleWord(w: Omit<SavedWord, 'added'>) {
  setState((s) => {
    const exists = s.words.some((x) => x.id === w.id);
    const words = exists ? s.words.filter((x) => x.id !== w.id) : [...s.words, { ...w, added: todayKey() }];
    return { ...s, words };
  });
}

export function setWordKnown(id: string, known: boolean) {
  setState((s) => ({ ...s, words: s.words.map((w) => (w.id === id ? { ...w, known } : w)) }));
}

export const newId = () => Math.random().toString(36).slice(2, 10);
