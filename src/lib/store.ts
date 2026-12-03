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

export type SyncMode = 'loading' | 'cloud' | 'local' | 'cloud-offline';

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

let cloud: { col: any } | null = null;
/** buluta en son yazılan (veya buluttan okunan) doküman içerikleri */
const saved = new Map<string, string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;
let dirty = false;

function scheduleFlush(delay = 700) {
  dirty = true;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, delay);
}

async function flush() {
  flushTimer = null;
  writeLocal();
  if (!cloud) {
    dirty = false;
    return;
  }
  if (flushing) {
    scheduleFlush(400);
    return;
  }
  flushing = true;
  dirty = false;
  try {
    const docs = toDocs(state);
    const ids = new Set([...Object.keys(docs), ...saved.keys()]);
    for (const id of ids) {
      const body = docs[id];
      const json = body ? JSON.stringify(body) : '';
      if (saved.get(id) === json) continue;
      if (body) await cloud.col.doc(id).set(body);
      else await cloud.col.doc(id).delete();
      if (json) saved.set(id, json);
      else saved.delete(id);
    }
    if (syncMode === 'cloud-offline') setMode('cloud');
  } catch (e: any) {
    console.warn('kayıt hatası', e);
    if (e?.code === 'unavailable' || e?.code === 'resource_exhausted') {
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

async function pullCloud(): Promise<boolean> {
  if (!cloud) return false;
  const snap = await cloud.col.get();
  const docs: Record<string, Record<string, unknown>> = {};
  for (const d of snap.docs) if (d.exists) docs[d.id] = d.data();
  saved.clear();
  for (const [id, body] of Object.entries(docs)) saved.set(id, JSON.stringify(body));
  if (snap.docs.length === 0) return false;
  state = fromDocs(docs);
  writeLocal();
  emit();
  return true;
}

export async function initPersistence() {
  const claude = window.claude;
  if (!claude?.use) {
    setMode('local');
    return;
  }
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
    cloud = { col: db.collection('data/users/' + uid) };
    const had = await Promise.race([pullCloud(), timeout.then(() => 'timeout' as const)]);
    if (had === 'timeout') {
      setMode('cloud-offline');
      return;
    }
    setMode('cloud');
    // bulutta veri yoksa ve bu cihazda varsa: buluta taşı
    if (!had) {
      const local = readLocal();
      if (local && (Object.keys(local.hifz).length || local.zikirs.length || local.words.length)) {
        state = local;
        emit();
      }
      scheduleFlush(50);
    }
    // başka cihazda yapılan değişiklikleri sekmeye dönünce al
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !dirty && !flushing) pullCloud().catch(() => {});
    });
  } catch (e) {
    console.warn('bulut kullanılamıyor', e);
    cloud = null;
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
