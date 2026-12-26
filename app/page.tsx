'use client';
import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase';
import { Factory, ShieldCheck, Package, Users, ClipboardList, Wallet, LogOut, RefreshCw } from 'lucide-react';

type Profile = { full_name: string | null; role: 'owner'|'manager'|'production'|'inventory'|'finance'; organization_id: string };
const tiles = [
  { name: 'Orders', detail: 'Customer orders and order status', icon: ClipboardList },
  { name: 'Production floor', detail: 'Work queues, stages and quality checks', icon: Factory },
  { name: 'Inventory', detail: 'Fabric, trims and stock movements', icon: Package },
  { name: 'Team', detail: 'Employee accounts and permissions', icon: Users },
  { name: 'Finance', detail: 'Payments, costs and balances in LKR', icon: Wallet },
];
export default function Home() {
  const [email,setEmail] = useState(''); const [password,setPassword] = useState('');
  const [profile,setProfile] = useState<Profile|null>(null); const [status,setStatus] = useState('Checking session…'); const [busy,setBusy] = useState(false);
  const [supabase, setSupabase] = useState<ReturnType<typeof createClient>|null>(null);
  useEffect(()=>{ try { setSupabase(createClient()); } catch { setStatus('Setup required: add your Supabase URL and public anon key to .env.local.'); } },[]);
  async function loadProfile() {
    if (!supabase) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setProfile(null); setStatus('Sign in with your TAMBRA team account.'); return; }
    const { data, error } = await supabase.from('profiles').select('full_name,role,organization_id').eq('id',user.id).single();
    if (error || !data) {
  setProfile(null);
  setStatus(
    error
      ? `Profile lookup failed: ${error.message} (Code: ${error.code})`
      : 'Profile record not found.'
  );
  return;
    }
    setProfile(data as Profile); setStatus('Connected to the shared workspace.');
  }
  useEffect(()=>{ loadProfile().catch(()=>setStatus('Could not connect. Check Supabase configuration.')); },[]);
  async function signIn(e:React.FormEvent) { e.preventDefault(); if (!supabase) { setStatus('Supabase is not configured yet.'); return; } setBusy(true); setStatus('Signing in…'); const {error}=await supabase.auth.signInWithPassword({email,password}); if(error) setStatus(error.message); else await loadProfile(); setBusy(false); }
  async function signOut() { if (!supabase) return; await supabase.auth.signOut(); setProfile(null); setStatus('You have signed out.'); }
  return <main className="min-h-screen">
    <header className="bg-stone-950 text-white px-5 py-5 md:px-10 flex items-center justify-between"><div className="flex items-center gap-3"><div className="rounded-xl bg-amber-700 p-2"><Factory size={22}/></div><div><p className="font-semibold tracking-[.18em]">TAMBRA</p><p className="text-xs text-stone-400">PRODUCTION OS · VERSION 2.0</p></div></div><span className="text-xs rounded-full border border-stone-700 px-3 py-1 text-stone-300">SRI LANKA · LKR</span></header>
    <section className="max-w-6xl mx-auto px-5 py-8 md:px-10">
      {!profile ? <div className="max-w-md mx-auto bg-white border border-stone-200 rounded-2xl p-6 shadow-sm"><div className="flex items-center gap-2 mb-2"><ShieldCheck className="text-amber-700"/><h1 className="text-xl font-semibold">Team sign in</h1></div><p className="text-sm text-stone-500 mb-6">Use the account created for you by the TAMBRA owner.</p><form onSubmit={signIn} className="space-y-3"><label className="block text-sm">Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"/></label><label className="block text-sm">Password<input required type="password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"/></label><button disabled={busy || !supabase} className="w-full rounded-lg bg-stone-950 text-white py-2.5 font-medium disabled:opacity-50">{busy?'Please wait…':'Sign in'}</button></form><p className="text-xs text-stone-500 mt-4">{status}</p></div> : <><div className="flex flex-wrap items-end justify-between gap-4 mb-7"><div><p className="text-sm text-amber-800 font-semibold">WORKSPACE OVERVIEW</p><h1 className="text-3xl font-semibold mt-1">Welcome{profile.full_name ? `, ${profile.full_name}` : ''}</h1><p className="text-stone-500 mt-2">Your shared production workspace is connected.</p></div><button onClick={signOut} className="flex items-center gap-2 border border-stone-300 bg-white rounded-lg px-3 py-2 text-sm"><LogOut size={16}/> Sign out</button></div><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{tiles.map(t=><article key={t.name} className="bg-white border border-stone-200 rounded-2xl p-5"><t.icon className="text-amber-800" size={24}/><h2 className="font-semibold mt-4">{t.name}</h2><p className="text-sm text-stone-500 mt-1">{t.detail}</p><p className="text-xs text-stone-400 mt-4">Module foundation · next implementation phase</p></article>)}</div><div className="mt-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-950"><strong>Role:</strong> {profile.role} · Module access is enforced by database policies. The operational modules are being built in stages.</div></>}</section>
    <footer className="max-w-6xl mx-auto px-5 md:px-10 pb-8 text-xs text-stone-400 flex items-center gap-2"><RefreshCw size={13}/>{status}</footer>
  </main>;
}
