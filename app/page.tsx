'use client';

import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase';
import {
  Factory, ShieldCheck, Package, Users, Wallet,
  ClipboardList, LogOut, RefreshCw, Plus, ArrowLeft
} from 'lucide-react';

type Role = 'owner' | 'manager' | 'production' | 'inventory' | 'finance';
type Profile = { full_name: string | null; role: Role; organization_id: string };
type Employee = { id: string; full_name: string | null; role: Role };
type OrderStatus = 'quote' | 'confirmed' | 'cutting' | 'sewing' | 'decoration' | 'quality_check' | 'hold' | 'dispatched' | 'cancelled';
type Order = {
  id: string; order_number: string; product_name: string | null;
  quantity: number; total_lkr: number | null; status: OrderStatus;
  fabric_colour: string | null; created_at: string;
};
type ProductionStage = 'cutting' | 'sewing' | 'embroidery' | 'dtf' | 'finishing' | 'quality_check' | 'packing';
type TaskStatus = 'queued' | 'in_progress' | 'blocked' | 'done';
type ProductionTask = {
  id: string; order_id: string; stage: ProductionStage; assigned_to: string | null;
  status: TaskStatus; planned_quantity: number; completed_quantity: number;
  started_at: string | null; completed_at: string | null;
  notes: string | null; created_at: string;
};

const statuses: OrderStatus[] = ['quote', 'confirmed', 'cutting', 'sewing', 'decoration', 'quality_check', 'hold', 'dispatched', 'cancelled'];
const stages: ProductionStage[] = ['cutting', 'sewing', 'embroidery', 'dtf', 'finishing', 'quality_check', 'packing'];

const tiles = [
  { name: 'Orders', detail: 'Customer orders and order status', icon: ClipboardList },
  { name: 'Production floor', detail: 'Work queues, stages and quality checks', icon: Factory },
  { name: 'Inventory', detail: 'Fabric, trims and stock movements', icon: Package },
  { name: 'Team', detail: 'Employee accounts and permissions', icon: Users },
  { name: 'Finance', detail: 'Payments, costs and balances in LKR', icon: Wallet },
];

const inputClass = 'mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';
const labelStage = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

export default function Home() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState('Checking session…');
  const [busy, setBusy] = useState(false);
  const [supabase, setSupabase] = useState<ReturnType<typeof createClient> | null>(null);
  const [page, setPage] = useState<'dashboard' | 'orders' | 'new-order' | 'production' | 'new-task'>('dashboard');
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

  const [tasks, setTasks] = useState<ProductionTask[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [taskOrder, setTaskOrder] = useState('');
  const [taskStage, setTaskStage] = useState<ProductionStage>('cutting');
  const [taskEmployee, setTaskEmployee] = useState('');
  const [taskQuantity, setTaskQuantity] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskProgress, setTaskProgress] = useState<Record<string, string>>({});

  const isManager = profile?.role === 'owner' || profile?.role === 'manager';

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
      email,
      password
    });

    if (error) setStatus(error.message);
    else await loadProfile();

    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;

    await supabase.auth.signOut();
    setProfile(null);
    setTasks([]);
    setEmployees([]);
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

      const orderNumber =
        'TMB-' + new Date().toISOString().replace(/\D/g, '').slice(0, 14);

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
          notes: notes || null,
          created_by: user.id
        })
        .select('id')
        .single();

      if (orderError) throw orderError;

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

  async function loadProduction() {
    if (!supabase || !profile) return;

    setStatus('Loading production tasks…');

    const { data: taskData, error: taskError } = await supabase
      .from('production_tasks')
      .select('*')
      .order('created_at', { ascending: false });

    if (taskError) {
      setStatus('Could not load production tasks: ' + taskError.message);
      return;
    }

    setTasks((taskData || []) as ProductionTask[]);

    if (isManager) {
      const { data: employeeData, error: employeeError } = await supabase
        .from('profiles')
        .select('id,full_name,role')
        .eq('organization_id', profile.organization_id)
        .eq('active', true)
        .eq('role', 'production');

      if (employeeError) {
        setEmployees([]);
        setStatus(
          'Tasks loaded. Employee list unavailable: ' +
          employeeError.message
        );
      } else {
        setEmployees((employeeData || []) as Employee[]);
        setStatus('Production tasks loaded.');
      }
    } else {
      setEmployees([]);
      setStatus('Production tasks loaded. View-only access.');
    }
  }

  async function openProduction() {
    setPage('production');
    await loadOrders();
    await loadProduction();
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile || !isManager) return;

    if (!taskOrder) {
      setStatus('Please select an order.');
      return;
    }

    const quantity = Number(taskQuantity);

    if (!quantity || quantity <= 0) {
      setStatus('Enter a valid planned quantity.');
      return;
    }

    const selectedOrder = orders.find(o => o.id === taskOrder);

    if (selectedOrder && quantity > selectedOrder.quantity) {
      setStatus('Task quantity cannot exceed the order quantity.');
      return;
    }

    setBusy(true);
    setStatus('Creating production task…');

    const { error } = await supabase
      .from('production_tasks')
      .insert({
        organization_id: profile.organization_id,
        order_id: taskOrder,
        stage: taskStage,
        assigned_to: taskEmployee || null,
        status: 'queued',
        planned_quantity: quantity,
        completed_quantity: 0,
        notes: taskNotes.trim() || null
      });

    if (error) {
      setStatus('TASK ERROR: ' + error.message);
    } else {
      setStatus('Production task created successfully.');
      setTaskOrder('');
      setTaskStage('cutting');
      setTaskEmployee('');
      setTaskQuantity('');
      setTaskNotes('');
      await loadProduction();
      setPage('production');
    }

    setBusy(false);
  }

  // Save production progress. A blocked task must be resumed first.
  async function saveTaskProgress(task: ProductionTask) {
    if (!supabase || !isManager) return;

    if (task.status === 'blocked') {
      setStatus('Resume this task before changing its progress.');
      return;
    }

    const completed = Number(taskProgress[task.id]);

    if (
      !Number.isInteger(completed) ||
      completed < 0 ||
      completed > task.planned_quantity
    ) {
      setStatus(
        'Completed quantity must be between 0 and ' +
        task.planned_quantity + '.'
      );
      return;
    }

    let newStatus: TaskStatus = 'queued';

    if (completed >= task.planned_quantity) {
      newStatus = 'done';
    } else if (completed > 0) {
      newStatus = 'in_progress';
    }

    const now = new Date().toISOString();

    const updates = {
      completed_quantity: completed,
      status: newStatus,
      started_at: completed > 0 ? task.started_at || now : null,
      completed_at: newStatus === 'done' ? now : null
    };

    const { error } = await supabase
      .from('production_tasks')
      .update(updates)
      .eq('id', task.id);

    if (error) {
      setStatus('Task update failed: ' + error.message);
    } else {
      setStatus('Production progress updated.');
      await loadProduction();
    }
  }

  // NEW FEATURE: Block or resume an unfinished production task.
  async function toggleTaskBlocked(task: ProductionTask) {
    if (!supabase || !isManager) return;

    if (task.status === 'done') {
      setStatus('Completed tasks cannot be blocked.');
      return;
    }

    const newStatus: TaskStatus =
      task.status === 'blocked'
        ? task.completed_quantity >= task.planned_quantity
          ? 'done'
          : task.completed_quantity > 0
            ? 'in_progress'
            : 'queued'
        : 'blocked';

    const { error } = await supabase
      .from('production_tasks')
      .update({
        status: newStatus,
        completed_at: newStatus === 'done'
          ? new Date().toISOString()
          : null
      })
      .eq('id', task.id);

    if (error) {
      setStatus('Task status update failed: ' + error.message);
    } else {
      setStatus(
        newStatus === 'blocked'
          ? 'Task marked as blocked.'
          : 'Task resumed.'
      );
      await loadProduction();
    }
  }

  function getOrder(task: ProductionTask) {
    return orders.find(order => order.id === task.order_id);
  }

  function getEmployeeName(id: string | null) {
    if (!id) return 'Unassigned';

    const employee = employees.find(person => person.id === id);

    return employee?.full_name || 'Assigned employee';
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
            <p className="text-xs text-stone-400">
              PRODUCTION OS · VERSION 2.0
            </p>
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
                <input
                  required
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="block text-sm">
                Password
                <input
                  required
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className={inputClass}
                />
              </label>

              <button
                disabled={busy || !supabase}
                className="w-full rounded-lg bg-stone-950 text-white py-2.5 font-medium disabled:opacity-50"
              >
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

              <button
                onClick={signOut}
                className="flex items-center gap-2 border border-stone-300 bg-white rounded-lg px-3 py-2 text-sm"
              >
                <LogOut size={16} /> Sign out
              </button>
            </div>

            {page === 'dashboard' && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {tiles.map(t => (
                  <button
                    key={t.name}
                    onClick={() => {
                      if (t.name === 'Orders') setPage('orders');
                      if (t.name === 'Production floor') openProduction();
                    }}
                    className="text-left bg-white border border-stone-200 rounded-2xl p-5 hover:border-amber-700"
                  >
                    <t.icon className="text-amber-800" size={24} />
                    <h2 className="font-semibold mt-4">{t.name}</h2>
                    <p className="text-sm text-stone-500 mt-1">{t.detail}</p>
                    <p className="text-xs text-amber-800 mt-4">
                      {t.name === 'Orders'
                        ? 'Open order management →'
                        : t.name === 'Production floor'
                          ? 'Open production management →'
                          : 'Coming in a future phase'}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {page === 'orders' && (
              <div>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                  <button
                    onClick={() => setPage('dashboard')}
                    className="flex items-center gap-2 text-sm text-stone-600"
                  >
                    <ArrowLeft size={17} /> Dashboard
                  </button>

                  <button
                    onClick={() => setPage('new-order')}
                    className="flex items-center gap-2 rounded-lg bg-stone-950 text-white px-4 py-2.5 text-sm"
                  >
                    <Plus size={17} /> New order
                  </button>
                </div>

                <h2 className="text-2xl font-semibold mb-4">
                  Customer orders
                </h2>

                {orders.length === 0 ? (
                  <div className="bg-white rounded-xl border border-stone-200 p-8 text-center text-stone-500">
                    No orders yet. Create your first TAMBRA order.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map(order => (
                      <div
                        key={order.id}
                        className="bg-white border border-stone-200 rounded-xl p-4"
                      >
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
                            <label className="text-xs text-stone-500">
                              Order status
                            </label>
                            <select
                              value={order.status}
                              onChange={e =>
                                updateOrderStatus(
                                  order.id,
                                  e.target.value as OrderStatus
                                )
                              }
                              className={inputClass}
                            >
                              {statuses.map(s => (
                                <option key={s} value={s}>
                                  {s.replace('_', ' ')}
                                </option>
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
                <button
                  onClick={() => setPage('orders')}
                  className="flex items-center gap-2 text-sm text-stone-600 mb-5"
                >
                  <ArrowLeft size={17} /> Back to orders
                </button>

                <h2 className="text-2xl font-semibold mb-5">
                  Create garment order
                </h2>

                <form
                  onSubmit={createOrder}
                  className="bg-white border border-stone-200 rounded-2xl p-5 md:p-7 space-y-5"
                >
                  <div>
                    <h3 className="font-semibold mb-3">Customer details</h3>
                    <label className="block text-sm">
                      Customer name *
                      <input
                        required
                        value={customerName}
                        onChange={e => setCustomerName(e.target.value)}
                        className={inputClass}
                        placeholder="Customer or company name"
                      />
                    </label>

                    <label className="block text-sm mt-3">
                      Phone number
                      <input
                        value={customerPhone}
                        onChange={e => setCustomerPhone(e.target.value)}
                        className={inputClass}
                        placeholder="Customer phone number"
                      />
                    </label>
                  </div>

                  <div className="border-t border-stone-200 pt-5">
                    <h3 className="font-semibold mb-3">Product details</h3>
                    <label className="block text-sm">
                      Product name *
                      <input
                        required
                        value={productName}
                        onChange={e => setProductName(e.target.value)}
                        className={inputClass}
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <label className="text-sm">
                        Fabric colour
                        <input
                          value={colour}
                          onChange={e => setColour(e.target.value)}
                          className={inputClass}
                          placeholder="Graphite Grey"
                        />
                      </label>

                      <label className="text-sm">
                        GSM
                        <input
                          type="number"
                          min="1"
                          value={gsm}
                          onChange={e => setGsm(e.target.value)}
                          className={inputClass}
                        />
                      </label>

                      <label className="text-sm">
                        Decoration
                        <select
                          value={decoration}
                          onChange={e => setDecoration(e.target.value)}
                          className={inputClass}
                        >
                          <option>Embroidery</option>
                          <option>DTF</option>
                          <option>Screen printing</option>
                          <option>Plain</option>
                          <option>Other</option>
                        </select>
                      </label>

                      <label className="text-sm">
                        Due date
                        <input
                          type="date"
                          value={dueDate}
                          onChange={e => setDueDate(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="border-t border-stone-200 pt-5">
                    <h3 className="font-semibold mb-3">Size breakdown</h3>
                    <div className="space-y-2">
                      {sizes.map((item, index) => (
                        <div key={index} className="grid grid-cols-2 gap-3">
                          <input
                            value={item.size}
                            onChange={e =>
                              setSizes(old => old.map((s, i) =>
                                i === index ? { ...s, size: e.target.value } : s
                              ))
                            }
                            className={inputClass}
                            placeholder="Size"
                          />
                          <input
                            type="number"
                            min="0"
                            value={item.quantity}
                            onChange={e =>
                              setSizes(old => old.map((s, i) =>
                                i === index ? { ...s, quantity: e.target.value } : s
                              ))
                            }
                            className={inputClass}
                            placeholder="Quantity"
                          />
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSizes(old => [...old, { size: '', quantity: '0' }])}
                      className="text-sm text-amber-800 mt-3"
                    >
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
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={unitPrice}
                        onChange={e => setUnitPrice(e.target.value)}
                        className={inputClass}
                      />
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
                    <textarea
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      className={inputClass}
                      rows={3}
                      placeholder="Additional order instructions"
                    />
                  </label>

                  <button
                    disabled={busy}
                    className="w-full rounded-lg bg-stone-950 text-white py-3 font-medium disabled:opacity-50"
                  >
                    {busy ? 'Saving order…' : 'Save order'}
                  </button>
                </form>
              </div>
            )}

            {/* PRODUCTION FLOOR */}
            {page === 'production' && (
              <div>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                  <button
                    onClick={() => setPage('dashboard')}
                    className="flex items-center gap-2 text-sm text-stone-600"
                  >
                    <ArrowLeft size={17} /> Dashboard
                  </button>

                  <div className="flex gap-2">
                    <button
                      onClick={loadProduction}
                      className="flex items-center gap-2 border border-stone-300 bg-white rounded-lg px-3 py-2 text-sm"
                    >
                      <RefreshCw size={15} /> Refresh
                    </button>

                    {isManager && (
                      <button
                        onClick={() => setPage('new-task')}
                        className="flex items-center gap-2 rounded-lg bg-stone-950 text-white px-4 py-2.5 text-sm"
                      >
                        <Plus size={17} /> New task
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="text-2xl font-semibold mb-2">Production floor</h2>
                <p className="text-sm text-stone-500 mb-5">
                  Production stages, assigned work and completed quantities.
                </p>

                <div className="grid grid-cols-3 gap-3 mb-5">
                  <div className="bg-white border border-stone-200 rounded-xl p-3">
                    <p className="text-xs text-stone-500">Total tasks</p>
                    <p className="text-2xl font-semibold">{tasks.length}</p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-3">
                    <p className="text-xs text-stone-500">In progress</p>
                    <p className="text-2xl font-semibold">
                      {tasks.filter(t => t.status === 'in_progress').length}
                    </p>
                  </div>
                  <div className="bg-white border border-stone-200 rounded-xl p-3">
                    <p className="text-xs text-stone-500">Completed</p>
                    <p className="text-2xl font-semibold">
                      {tasks.filter(t => t.status === 'done').length}
                    </p>
                  </div>
                </div>

                {tasks.length === 0 ? (
                  <div className="bg-white rounded-xl border border-stone-200 p-8 text-center">
                    <Factory className="mx-auto text-stone-400" size={32} />
                    <p className="font-semibold mt-3">No production tasks yet</p>
                    <p className="text-sm text-stone-500 mt-1">
                      Create a task from an existing customer order.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tasks.map(task => {
                      const order = getOrder(task);

                      return (
                        <div
                          key={task.id}
                          className="bg-white border border-stone-200 rounded-xl p-4"
                        >
                          <div className="flex flex-wrap justify-between gap-3">
                            <div>
                              <p className="font-semibold">
                                {order?.order_number || 'Order'}
                              </p>
                              <p className="text-sm text-stone-600">
                                {order?.product_name || 'Garment order'}
                              </p>
                              <p className="text-sm font-medium text-amber-800 mt-2">
                                {labelStage(task.stage)}
                              </p>
                              <p className="text-xs text-stone-500 mt-1">
                                Assigned: {getEmployeeName(task.assigned_to)}
                              </p>
                            </div>

                            <div className="text-right">
                              <span className={
                                'inline-block rounded-full px-3 py-1 text-xs ' +
                                (task.status === 'done'
                                  ? 'bg-green-100 text-green-800'
                                  : task.status === 'in_progress'
                                    ? 'bg-blue-100 text-blue-800'
                                    : task.status === 'blocked'
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-stone-100 text-stone-700')
                              }>
                                {labelStage(task.status)}
                              </span>

                              <p className="text-sm mt-3">
                                {task.completed_quantity} / {task.planned_quantity} pieces
                              </p>
                            </div>
                          </div>

                          {/* BLOCK / RESUME CONTROLS */}
                          {isManager && (
                            <div className="border-t border-stone-200 mt-4 pt-3">
                              {task.status !== 'done' && (
                                <button
                                  type="button"
                                  onClick={() => toggleTaskBlocked(task)}
                                  className={
                                    task.status === 'blocked'
                                      ? 'rounded-lg bg-emerald-700 text-white px-4 py-2 text-sm font-medium'
                                      : 'rounded-lg bg-red-700 text-white px-4 py-2 text-sm font-medium'
                                  }
                                >
                                  {task.status === 'blocked'
                                    ? 'Resume task'
                                    : 'Mark as blocked'}
                                </button>
                              )}

                              {task.status === 'blocked' ? (
                                <p className="text-sm text-red-700 mt-3">
                                  This task is blocked. Resume it before updating completed quantity.
                                </p>
                              ) : task.status !== 'done' ? (
                                <>
                                  <label className="block text-xs text-stone-500 mt-3">
                                    Update completed quantity
                                    <input
                                      type="number"
                                      min="0"
                                      max={task.planned_quantity}
                                      value={
                                        taskProgress[task.id] ??
                                        String(task.completed_quantity)
                                      }
                                      onChange={e =>
                                        setTaskProgress(old => ({
                                          ...old,
                                          [task.id]: e.target.value
                                        }))
                                      }
                                      className={inputClass}
                                    />
                                  </label>

                                  <button
                                    onClick={() => saveTaskProgress(task)}
                                    className="mt-3 rounded-lg bg-stone-950 text-white px-4 py-2 text-sm"
                                  >
                                    Save progress
                                  </button>
                                </>
                              ) : (
                                <p className="text-sm text-green-700 mt-3">
                                  This task is completed.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* CREATE PRODUCTION TASK */}
            {page === 'new-task' && (
              <div>
                <button
                  onClick={() => setPage('production')}
                  className="flex items-center gap-2 text-sm text-stone-600 mb-5"
                >
                  <ArrowLeft size={17} /> Back to production
                </button>

                <h2 className="text-2xl font-semibold mb-5">
                  Create production task
                </h2>

                {!isManager ? (
                  <div className="bg-white border border-stone-200 rounded-xl p-6">
                    You do not have permission to create production tasks.
                  </div>
                ) : (
                  <form
                    onSubmit={createTask}
                    className="bg-white border border-stone-200 rounded-2xl p-5 md:p-7 space-y-4"
                  >
                    <label className="block text-sm">
                      Select customer order *
                      <select
                        required
                        value={taskOrder}
                        onChange={e => {
                          setTaskOrder(e.target.value);
                          const selected = orders.find(o => o.id === e.target.value);
                          if (selected) setTaskQuantity(String(selected.quantity));
                        }}
                        className={inputClass}
                      >
                        <option value="">Choose an order</option>
                        {orders.map(order => (
                          <option key={order.id} value={order.id}>
                            {order.order_number} — {order.product_name || 'Garment'} ({order.quantity} pcs)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-sm">
                      Production stage *
                      <select
                        required
                        value={taskStage}
                        onChange={e => setTaskStage(e.target.value as ProductionStage)}
                        className={inputClass}
                      >
                        {stages.map(stage => (
                          <option key={stage} value={stage}>
                            {labelStage(stage)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-sm">
                      Assign production employee
                      <select
                        value={taskEmployee}
                        onChange={e => setTaskEmployee(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">Unassigned — assign later</option>
                        {employees.map(employee => (
                          <option key={employee.id} value={employee.id}>
                            {employee.full_name || 'Unnamed employee'}
                          </option>
                        ))}
                      </select>

                      {employees.length === 0 && (
                        <p className="text-xs text-stone-500 mt-2">
                          No active production employees yet. You can create the task without an assignment.
                        </p>
                      )}
                    </label>

                    <label className="block text-sm">
                      Planned quantity *
                      <input
                        required
                        type="number"
                        min="1"
                        value={taskQuantity}
                        onChange={e => setTaskQuantity(e.target.value)}
                        className={inputClass}
                        placeholder="Number of pieces"
                      />
                    </label>

                    <label className="block text-sm">
                      Task notes
                      <textarea
                        value={taskNotes}
                        onChange={e => setTaskNotes(e.target.value)}
                        className={inputClass}
                        rows={3}
                        placeholder="Instructions for this production stage"
                      />
                    </label>

                    <button
                      disabled={busy || orders.length === 0}
                      className="w-full rounded-lg bg-stone-950 text-white py-3 font-medium disabled:opacity-50"
                    >
                      {busy ? 'Creating task…' : 'Create production task'}
                    </button>

                    {orders.length === 0 && (
                      <p className="text-xs text-red-700">
                        Create a customer order before creating a production task.
                      </p>
                    )}
                  </form>
                )}
              </div>
            )}

            <div className="mt-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-950">
              <strong>Role:</strong> {profile.role}
              {isManager
                ? ' · Production management access'
                : ' · Production view-only access'}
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
