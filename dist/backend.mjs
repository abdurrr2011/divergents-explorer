// One small interface over Supabase (production) or a browser-only demo store.
import {backendConfig} from './backend-config.mjs';

export async function createBackend(storage, config = backendConfig) {
  if (config.mode === 'supabase' && config.url && config.anonKey) {
    try {
      const {createClient} = await import(config.clientModule);
      const client = createClient(config.url, config.anonKey, {auth: {persistSession: true, detectSessionInUrl: true}});
      return supabaseBackend(client);
    } catch (error) {
      console.warn('Accounts unavailable:', error);
      return null;
    }
  }
  if (config.mode === 'demo') return demoBackend(storage);
  return null;
}

const listKey = (kind, id) => `${kind}\u0000${id}`;
const redirectUrl = () => (globalThis.location ? location.origin + location.pathname : undefined);
const fail = error => { if (error) throw error; };

function supabaseBackend(sb) {
  let user = null, cache = new Set();
  const asUser = session => (session?.user ? {id: session.user.id, email: session.user.email} : null);
  return {
    mode: 'supabase',
    auth: {
      async session() { const {data} = await sb.auth.getSession(); user = asUser(data.session); return user; },
      onChange(callback) { sb.auth.onAuthStateChange((event, session) => { user = asUser(session); callback(event, user); }); },
      async signUp({email, password, displayName, grade}) {
        const {data, error} = await sb.auth.signUp({email, password, options: {data: {display_name: displayName || null, grade: grade || null}, emailRedirectTo: redirectUrl()}});
        fail(error); user = asUser(data.session); return {needsConfirmation: !data.session};
      },
      async signIn({email, password}) { const {data, error} = await sb.auth.signInWithPassword({email, password}); fail(error); user = asUser(data.session); return user; },
      async signOut() { await sb.auth.signOut(); user = null; cache = new Set(); },
      async resetPassword(email) { const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: redirectUrl()}); fail(error); },
      async updatePassword(password) { const {error} = await sb.auth.updateUser({password}); fail(error); }
    },
    profile: {
      async get() { if (!user) return null; const {data, error} = await sb.from('profiles').select('id,display_name,grade,role,blocked').eq('id', user.id).maybeSingle(); fail(error); return data && {...data, email: user.email}; },
      async update({display_name, grade}) { const {error} = await sb.from('profiles').update({display_name: display_name || null, grade: grade || null}).eq('id', user.id); fail(error); }
    },
    lists: {
      async load() {
        const {data, error} = await sb.from('shortlists').select('route_id,kind'); fail(error);
        cache = new Set(data.map(row => listKey(row.kind, row.route_id)));
        return {saved: data.filter(r => r.kind === 'saved').map(r => r.route_id), compare: data.filter(r => r.kind === 'compare').map(r => r.route_id)};
      },
      async save(saved, compare) {
        const want = new Set([...saved.map(id => listKey('saved', id)), ...compare.map(id => listKey('compare', id))]);
        const add = [...want].filter(k => !cache.has(k)).map(k => { const [kind, route_id] = k.split('\u0000'); return {kind, route_id}; });
        const drop = [...cache].filter(k => !want.has(k));
        if (add.length) { const {error} = await sb.from('shortlists').insert(add); fail(error); }
        for (const k of drop) { const [kind, route_id] = k.split('\u0000'); const {error} = await sb.from('shortlists').delete().match({kind, route_id, user_id: user.id}); fail(error); }
        cache = want;
      }
    },
    admin: {
      async users() { const {data, error} = await sb.rpc('admin_users'); fail(error); return data; },
      async setRole(id, role) { const {error} = await sb.from('profiles').update({role}).eq('id', id); fail(error); },
      async setBlocked(id, blocked) { const {error} = await sb.from('profiles').update({blocked}).eq('id', id); fail(error); },
      async stats() { const {data, error} = await sb.rpc('admin_stats'); fail(error); return data; },
      async records() { const {data, error} = await sb.from('catalogue_records').select('kind,id,data,published,updated_at').order('updated_at', {ascending: false}); fail(error); return data; },
      async saveRecord({kind, id, data, published}) { const {error} = await sb.from('catalogue_records').upsert({kind, id, data, published, updated_by: user.id, updated_at: new Date().toISOString()}, {onConflict: 'kind,id'}); fail(error); },
      async deleteRecord(kind, id) { const {error} = await sb.from('catalogue_records').delete().match({kind, id}); fail(error); }
    },
    catalogue: {
      async published() { const {data, error} = await sb.from('catalogue_records').select('kind,id,data').eq('published', true); fail(error); return data; }
    }
  };
}

// ---- Demo store: everything stays in this browser's localStorage. -----------------
const DEMO_KEY = 'divergents.demo.backend';
async function hash(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function demoError(code) { const error = new Error(code); error.code = code; return error; }

export function demoBackend(storage) {
  const read = () => { try { return JSON.parse(storage.getItem(DEMO_KEY)) || {}; } catch { return {}; } };
  const write = db => { try { storage.setItem(DEMO_KEY, JSON.stringify(db)); } catch { /* storage full or blocked */ } };
  const db = () => { const value = read(); value.users ??= []; value.lists ??= {}; value.records ??= []; return value; };
  const listeners = [];
  const current = () => { const d = db(); return d.users.find(u => u.id === d.session) || null; };
  const emit = event => { const u = current(); listeners.forEach(cb => cb(event, u && {id: u.id, email: u.email})); };
  const requireAdmin = () => { const u = current(); if (!u || u.role !== 'admin' || u.blocked) throw demoError('not_allowed'); return u; };
  return {
    mode: 'demo',
    auth: {
      async session() { const u = current(); return u && {id: u.id, email: u.email}; },
      onChange(callback) { listeners.push(callback); },
      async signUp({email, password, displayName, grade}) {
        const d = db(), normal = String(email).trim().toLowerCase();
        if (d.users.some(u => u.email === normal)) throw demoError('user_already_exists');
        const user = {id: 'demo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), email: normal, hash: await hash(normal + '\n' + password),
          display_name: displayName || null, grade: grade || null, role: d.users.length ? 'student' : 'admin', blocked: false, created_at: new Date().toISOString()};
        d.users.push(user); d.session = user.id; write(d); emit('SIGNED_IN'); return {needsConfirmation: false};
      },
      async signIn({email, password}) {
        const d = db(), normal = String(email).trim().toLowerCase(), u = d.users.find(x => x.email === normal);
        if (!u || u.hash !== await hash(normal + '\n' + password)) throw demoError('invalid_credentials');
        d.session = u.id; write(d); emit('SIGNED_IN'); return {id: u.id, email: u.email};
      },
      async signOut() { const d = db(); d.session = null; write(d); emit('SIGNED_OUT'); },
      async resetPassword() { throw demoError('demo_reset'); },
      async updatePassword(password) { const d = db(), u = d.users.find(x => x.id === d.session); if (!u) throw demoError('not_allowed'); u.hash = await hash(u.email + '\n' + password); write(d); }
    },
    profile: {
      async get() { const u = current(); return u && {id: u.id, email: u.email, display_name: u.display_name, grade: u.grade, role: u.role, blocked: u.blocked}; },
      async update({display_name, grade}) { const d = db(), u = d.users.find(x => x.id === d.session); if (!u) return; u.display_name = display_name || null; u.grade = grade || null; write(d); }
    },
    lists: {
      async load() { const d = db(); return d.lists[d.session] || {saved: [], compare: []}; },
      async save(saved, compare) { const d = db(); if (!d.session) return; d.lists[d.session] = {saved: [...saved], compare: [...compare]}; write(d); }
    },
    admin: {
      async users() { requireAdmin(); return db().users.map(({hash: _, ...u}) => u); },
      async setRole(id, role) { requireAdmin(); const d = db(), u = d.users.find(x => x.id === id); if (u) u.role = role; write(d); },
      async setBlocked(id, blocked) { requireAdmin(); const d = db(), u = d.users.find(x => x.id === id); if (u) u.blocked = blocked; write(d); },
      async stats() {
        requireAdmin(); const d = db(), counts = new Map(), grades = {};
        for (const list of Object.values(d.lists)) for (const id of list.saved || []) counts.set(id, (counts.get(id) || 0) + 1);
        for (const u of d.users) { const key = u.grade ? String(u.grade) : 'unknown'; grades[key] = (grades[key] || 0) + 1; }
        const month = Date.now() - 30 * 864e5;
        return {users: d.users.length, signups_30d: d.users.filter(u => Date.parse(u.created_at) > month).length, students_by_grade: grades,
          saved: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([route_id, count]) => ({route_id, count}))};
      },
      async records() { requireAdmin(); return [...db().records].sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))); },
      async saveRecord({kind, id, data, published}) { requireAdmin(); const d = db(); d.records = d.records.filter(r => !(r.kind === kind && r.id === id)); d.records.push({kind, id, data, published, updated_at: new Date().toISOString()}); write(d); },
      async deleteRecord(kind, id) { requireAdmin(); const d = db(); d.records = d.records.filter(r => !(r.kind === kind && r.id === id)); write(d); }
    },
    catalogue: {
      async published() { return db().records.filter(r => r.published).map(({kind, id, data}) => ({kind, id, data})); }
    }
  };
}

// Admin "bundle" records add or override one institution + programme + route (+ source, deadline).
export function applyCatalogueRecords(catalogue, records, addPhrases) {
  const upsert = (list, item) => { if (!item?.id) return; const existing = list.find(x => x.id === item.id); if (existing) Object.assign(existing, item); else list.push(item); };
  for (const record of records || []) {
    if (record.kind !== 'bundle' || !record.data) continue;
    const {institution, programme, route, source, deadline, phrases} = record.data;
    try {
      if (phrases) addPhrases(phrases);
      upsert(catalogue.sources, source);
      upsert(catalogue.institutions, institution);
      upsert(catalogue.programmes, programme);
      upsert(catalogue.routes, route);
      upsert(catalogue.deadlines, deadline);
    } catch (error) { console.warn('Skipped catalogue record', record.id, error); }
  }
  return catalogue;
}
