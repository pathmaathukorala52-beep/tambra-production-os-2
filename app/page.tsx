
'use client';

import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase';
import {
  Factory, ShieldCheck, Package, Users, ClipboardList,
  Wallet, LogOut, RefreshCw, Plus, ArrowLeft
} from 'lucide-react';

type Profile = {
  full_name: string | null;
  role: 'owner' | 'manager' | 'production' | 'inventory' | 'finance';
  organization_id: string;
};

type OrderStatus =
  | 'quote' | 'confirmed' | 'cutting' | 'sewing'
  | 'decoration' | 'quality_check' | 'hold'
  | 'dispatched' | 'cancelled';

type Order = {
  id: string;
  order_number: string;
  product_name: string | null;
  quantity: number;
  total_lkr: number | null;
  status: OrderStatus;
  fabric_colour: string | null;
  created_at: string;
};

const statuses: OrderStatus[] = [
  'quote', 'confirmed', 'cutting', 'sewing',
  'decoration', 'quality_check', 'hold',
  'dispatched', 'cancelled'
];

const tiles = [
  { name: 'Orders', detail: 'Customer orders and order status', icon: ClipboardList },
  { name: 'Production floor', detail: 'Work queues, stages and quality checks', icon: Factory },
  { name: 'Inventory', detail: 'Fabric, trims and stock movements', icon: Package },
  { name: 'Team', detail: 'Employee accounts and permissions', icon: Users },
  { name: 'Finance', detail: 'Payments, costs and balances in LKR', icon: Wallet },
];

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';

export default function Home() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState('Checking session…');
  const [busy, setBusy] = useState(false);
  const [supabase, setSupabase] =
    useState<ReturnType<typeof createClient> | null>(null);

  const [page, setPage] = useState<'dashboard' | 'orders' | 'new-order'>('dashboard');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [productName, setProductName] = useState('Premium Heavyweight T-shirt');
  const [colour, setColour] = useState('');
  const [gsm, setGsm] = useState('240');
  const [decoration, setDecoration] = useState('Embroidery');
  const [dueDate, setDueDate] = useState('');
  const [unitPrice, setUnitPrice] = useState('0');
  const [notes, setNotes] = useState('');
  const [sizes, setSizes] = useState([
    { size: 'S', quantity: '0' },
    { size: 'M', quantity: '0' },
    { size: 'L', quantity: '0' },
    { size: 'XL', quantity: '0' },
  ]);

  const totalQuantity = sizes.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0
  );
  const totalPrice = totalQuantity * Math.max(0, Number(unitPrice) || 0);

  useEffect(() => {
    try {
      setSupabase(createClient());
    } catch {
      setStatus('Setup required: check Supabase configuration.');
    }
  }, []);

  async function loadProfile() {
    if (!supabase) return;

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setProfile(null);
      setStatus('Sign in with your TAMBRA team account.');
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('full_name,role,organization_id')
      .eq('id', user.id)
      .single();

    if (error || !data) {
      setProfile(null);
      setStatus(error ? error.message : 'Profile not found.');
      return;
    }

    setProfile(data as Profile);
    setStatus('Connected to the shared workspace.');
  }

  useEffect(() => {
    if (supabase) {
      loadProfile().catch(() => setStatus('Could not connect.'));
    }
  }, [supabase]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    setBusy(true);
    setStatus('Signing in…');

    const { error } = await supabase.auth.signInWithPassword({
      email, password
    });

    if (error) setStatus(error.message);
    else await loadProfile();

    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setPage('dashboard');
    setStatus('You have signed out.');
  }

  async function loadOrders() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setStatus('Could not load orders: ' + error.message);
      return;
    }

    setOrders((data || []) as Order[]);
  }

  useEffect(() => {
    if (profile && supabase) loadOrders();
  }, [profile, supabase]);

  async function createOrder(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile) return;

    if (!customerName.trim() || !productName.trim()) {
      setStatus('Please enter a customer and product name.');
      return;
    }

    if (totalQuantity <= 0) {
      setStatus('Please enter at least one garment quantity.');
      return;
    }

    setBusy(true);
    setStatus('Saving order…');

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) throw new Error('Please sign in again.');

      // Create customer record
      const { data: customer, error: customerError } = await supabase
        .from('customers')
        .insert({
          organization_id: profile.organization_id,
          name: customerName.trim(),
          phone: customerPhone.trim() || null
        })
        .select('id')
        .single();

      if (customerError) throw customerError;

      // Generate a unique order number
      const orderNumber =
        'TMB-' + new Date().toISOString().replace(/\D/g, '').slice(0, 14);

      // Save main order
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          organization_id: profile.organization_id,
          customer_id: customer.id,
          order_number: orderNumber,
          product_name: productName.trim(),
          status: 'quote',
          due_date: dueDate || null,
          decoration: decoration || null,
          fabric_colour: colour || null,
          gsm: gsm ? Number(gsm) : null,
          quantity: totalQuantity,
          unit_price_lkr: Number(unitPrice) || 0,
          total_lkr: totalPrice,
          notes: notes || null,
          created_by: user.id
        })
        .select('id')
        .single();

      if (orderError) throw orderError;

      // Save garment size breakdown
      const items = sizes
        .filter(item => Number(item.quantity) > 0)
        .map(item => ({
          organization_id: profile.organization_id,
          order_id: order.id,
          size_label: item.size,
          quantity: Number(item.quantity)
        }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(items);

      if (itemsError) {
        throw new Error(
          'Order created, but size details could not be saved: ' +
          itemsError.message
        );
      }

      setStatus('Order ' + orderNumber + ' saved successfully.');
      setCustomerName('');
      setCustomerPhone('');
      setColour('');
      setDueDate('');
      setNotes('');
      setUnitPrice('0');
      setSizes([
        { size: 'S', quantity: '0' },
        { size: 'M', quantity: '0' },
        { size: 'L', quantity: '0' },
        { size: 'XL', quantity: '0' },
      ]);

      await loadOrders();
      setPage('orders');

    } catch (error: unknown) {
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String(error.message)
      : String(error);

  setStatus('ORDER ERROR: ' + message);
    }

    setBusy(false);
  }

  async function updateOrderStatus(id: string, newStatus: OrderStatus) {
    if (!supabase) return;

    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      setStatus('Status update failed: ' + error.message);
    } else {
      setStatus('Order status updated.');
      await loadOrders();
    }
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <header className="bg-stone-950 text-white px-5 py-5 md:px-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-amber-700 p-2">
            <Factory size={22} />
          </div>
          <div>
            <p className="font-semibold tracking-[.18em]">TAMBRA</p>
            <p className="text-xs text-stone-400">PRODUCTION OS · VERSION 2.0</p>
          </div>
        </div>
        <span className="text-xs rounded-full border border-stone-700 px-3 py-1 text-stone-300">
          SRI LANKA · LKR
        </span>
      </header>

      <section className="max-w-6xl mx-auto px-5 py-8 md:px-10">

        {!profile ? (
          <div className="max-w-md mx-auto bg-white border border-stone-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="text-amber-700" />
              <h1 className="text-xl font-semibold">Team sign in</h1>
            </div>
            <p className="text-sm text-stone-500 mb-6">
              Use your TAMBRA team account.
            </p>
            <form onSubmit={signIn} className="space-y-3">
              <label className="block text-sm">
                Email
                <input required type="email" value={email}
                  onChange={e => setEmail(e.target.value)}
                  className={inputClass} />
              </label>
              <label className="block text-sm">
                Password
                <input required type="password" value={password}
                  onChange={e => setPassword(e.target.value)}
                  className={inputClass} />
              </label>
              <button disabled={busy || !supabase}
                className="w-full rounded-lg bg-stone-950 text-white py-2.5 font-medium disabled:opacity-50">
                {busy ? 'Please wait…' : 'Sign in'}
              </button>
            </form>
            <p className="text-xs text-stone-500 mt-4">{status}</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
              <div>
                <p className="text-sm text-amber-800 font-semibold">
                  TAMBRA WORKSPACE
                </p>
                <h1 className="text-3xl font-semibold mt-1">
                  Welcome{profile.full_name ? ', ' + profile.full_name : ''}
                </h1>
              </div>
              <button onClick={signOut}
                className="flex items-center gap-2 border border-stone-300 bg-white rounded-lg px-3 py-2 text-sm">
                <LogOut size={16} /> Sign out
              </button>
            </div>

            {page === 'dashboard' && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {tiles.map(t => (
                  <button key={t.name}
                    onClick={() => t.name === 'Orders' && setPage('orders')}
                    className="text-left bg-white border border-stone-200 rounded-2xl p-5 hover:border-amber-700">
                    <t.icon className="text-amber-800" size={24} />
                    <h2 className="font-semibold mt-4">{t.name}</h2>
                    <p className="text-sm text-stone-500 mt-1">{t.detail}</p>
                    <p className="text-xs text-amber-800 mt-4">
                      {t.name === 'Orders' ? 'Open order management →' : 'Coming in a future phase'}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {page === 'orders' && (
              <div>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                  <button onClick={() => setPage('dashboard')}
                    className="flex items-center gap-2 text-sm text-stone-600">
                    <ArrowLeft size={17} /> Dashboard
                  </button>
                  <button onClick={() => setPage('new-order')}
                    className="flex items-center gap-2 rounded-lg bg-stone-950 text-white px-4 py-2.5 text-sm">
                    <Plus size={17} /> New order
                  </button>
                </div>

                <h2 className="text-2xl font-semibold mb-4">Customer orders</h2>

                {orders.length === 0 ? (
                  <div className="bg-white rounded-xl border border-stone-200 p-8 text-center text-stone-500">
                    No orders yet. Create your first TAMBRA order.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map(order => (
                      <div key={order.id}
                        className="bg-white border border-stone-200 rounded-xl p-4">
                        <div className="flex flex-wrap justify-between gap-3">
                          <div>
                            <p className="font-semibold">{order.order_number}</p>
                            <p className="text-sm text-stone-600">
                              {order.product_name || 'Garment order'}
                            </p>
                            <p className="text-xs text-stone-500 mt-1">
                              {order.fabric_colour || 'No colour'} · {order.quantity} pieces
                            </p>
                            <p className="font-medium mt-2">
                              LKR {Number(order.total_lkr || 0).toLocaleString('en-LK')}
                            </p>
                          </div>
                          <div>
                            <label className="text-xs text-stone-500">Order status</label>
                            <select value={order.status}
                              onChange={e => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                              className={inputClass}>
                              {statuses.map(s => (
                                <option key={s} value={s}>{s.replace('_', ' ')}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {page === 'new-order' && (
              <div>
                <button onClick={() => setPage('orders')}
                  className="flex items-center gap-2 text-sm text-stone-600 mb-5">
                  <ArrowLeft size={17} /> Back to orders
                </button>

                <h2 className="text-2xl font-semibold mb-5">Create garment order</h2>

                <form onSubmit={createOrder}
                  className="bg-white border border-stone-200 rounded-2xl p-5 md:p-7 space-y-5">

                  <div>
                    <h3 className="font-semibold mb-3">Customer details</h3>
                    <label className="block text-sm">
                      Customer name *
                      <input required value={customerName}
                        onChange={e => setCustomerName(e.target.value)}
                        className={inputClass} placeholder="Customer or company name" />
                    </label>
                    <label className="block text-sm mt-3">
                      Phone number
                      <input value={customerPhone}
                        onChange={e => setCustomerPhone(e.target.value)}
                        className={inputClass} placeholder="Customer phone number" />
                    </label>
                  </div>

                  <div className="border-t border-stone-200 pt-5">
                    <h3 className="font-semibold mb-3">Product details</h3>
                    <label className="block text-sm">
                      Product name *
                      <input required value={productName}
                        onChange={e => setProductName(e.target.value)}
                        className={inputClass} />
                    </label>
                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <label className="text-sm">
                        Fabric colour
                        <input value={colour}
                          onChange={e => setColour(e.target.value)}
                          className={inputClass} placeholder="Graphite Grey" />
                      </label>
                      <label className="text-sm">
                        GSM
                        <input type="number" min="1" value={gsm}
                          onChange={e => setGsm(e.target.value)}
                          className={inputClass} />
                      </label>
                      <label className="text-sm">
                        Decoration
                        <select value={decoration}
                          onChange={e => setDecoration(e.target.value)}
                          className={inputClass}>
                          <option>Embroidery</option>
                          <option>DTF</option>
                          <option>Screen printing</option>
                          <option>Plain</option>
                          <option>Other</option>
                        </select>
                      </label>
                      <label className="text-sm">
                        Due date
                        <input type="date" value={dueDate}
                          onChange={e => setDueDate(e.target.value)}
                          className={inputClass} />
                      </label>
                    </div>
                  </div>

                  <div className="border-t border-stone-200 pt-5">
                    <h3 className="font-semibold mb-3">Size breakdown</h3>
                    <div className="space-y-2">
                      {sizes.map((item, index) => (
                        <div key={index} className="grid grid-cols-2 gap-3">
                          <input value={item.size}
                            onChange={e => setSizes(old => old.map((s, i) =>
                              i === index ? { ...s, size: e.target.value } : s
                            ))}
                            className={inputClass} placeholder="Size" />
                          <input type="number" min="0" value={item.quantity}
                            onChange={e => setSizes(old => old.map((s, i) =>
                              i === index ? { ...s, quantity: e.target.value } : s
                            ))}
                            className={inputClass} placeholder="Quantity" />
                        </div>
                      ))}
                    </div>
                    <button type="button"
                      onClick={() => setSizes(old => [...old, { size: '', quantity: '0' }])}
                      className="text-sm text-amber-800 mt-3">
                      + Add another size
                    </button>
                    <p className="font-semibold mt-3">
                      Total quantity: {totalQuantity} pieces
                    </p>
                  </div>

                  <div className="border-t border-stone-200 pt-5">
                    <h3 className="font-semibold mb-3">Pricing</h3>
                    <label className="block text-sm">
                      Unit price (LKR per piece)
                      <input type="number" min="0" step="0.01"
                        value={unitPrice}
                        onChange={e => setUnitPrice(e.target.value)}
                        className={inputClass} />
                    </label>
                    <div className="bg-amber-50 rounded-xl p-4 mt-4">
                      <p className="text-sm text-stone-600">Order total</p>
                      <p className="text-2xl font-semibold text-amber-900">
                        LKR {totalPrice.toLocaleString('en-LK')}
                      </p>
                    </div>
                  </div>

                  <label className="block text-sm">
                    Notes
                    <textarea value={notes}
                      onChange={e => setNotes(e.target.value)}
                      className={inputClass} rows={3}
                      placeholder="Additional order instructions" />
                  </label>

                  <button disabled={busy}
                    className="w-full rounded-lg bg-stone-950 text-white py-3 font-medium disabled:opacity-50">
                    {busy ? 'Saving order…' : 'Save order'}
                  </button>
                </form>
              </div>
            )}

            <div className="mt-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-950">
              <strong>Role:</strong> {profile.role}
            </div>
          </>
        )}
      </section>

      <footer className="max-w-6xl mx-auto px-5 md:px-10 pb-8 text-xs text-stone-500 flex items-center gap-2">
        <RefreshCw size={13} /> {status}
      </footer>
    </main>
  );
}
