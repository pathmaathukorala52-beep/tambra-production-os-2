'use client';

import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase';
import {
  Factory, ShieldCheck, Package, Users, Wallet,
  ClipboardList, LogOut, RefreshCw, Plus, ArrowLeft,
  Search, Edit, UserCheck, UserX, Phone, Banknote,
  TrendingUp, AlertCircle, LayoutDashboard, FileText,
  Download, CheckCircle2, Clock, AlertTriangle, Scissors,
  Sparkles, ChevronRight, X
} from 'lucide-react';

type Role = 'owner' | 'manager' | 'production' | 'inventory' | 'finance';

type Profile = {
  full_name: string | null;
  role: Role;
  organization_id: string;
};

type Employee = {
  id: string;
  organization_id: string;
  full_name: string;
  phone: string | null;
  job_position: string;
  active: boolean;
  created_at: string;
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
  unit_price_lkr?: number | null;
  customer_id?: string;
  status: OrderStatus;
  due_date?: string | null;
  fabric_colour: string | null;
  created_at: string;
};

type ProductionStage =
  | 'cutting' | 'sewing' | 'embroidery' | 'dtf'
  | 'finishing' | 'quality_check' | 'packing';

type TaskStatus = 'queued' | 'in_progress' | 'blocked' | 'done';

type ProductionTask = {
  id: string;
  order_id: string;
  stage: ProductionStage;
  assigned_to: string | null;
  status: TaskStatus;
  planned_quantity: number;
  completed_quantity: number;
  started_at: string | null;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
};

type Customer = {
  id: string;
  name: string;
  phone: string | null;
};

type Payment = {
  id: string;
  order_id: string | null;
  customer_id: string | null;
  amount_lkr: number;
  method: string;
  reference: string | null;
  received_at: string;
  recorded_by: string;
};

type Expense = {
  id: string;
  organization_id: string;
  category: string;
  description: string;
  amount_lkr: number;
  expense_date: string;
  reference: string | null;
  recorded_by: string | null;
  created_at: string;
};

const expenseCategories = [
  'Materials',
  'Labour',
  'Printing & Embroidery',
  'Transport & Delivery',
  'Utilities',
  'Rent',
  'Maintenance',
  'Other'
];

const statuses: OrderStatus[] = [
  'quote', 'confirmed', 'cutting', 'sewing',
  'decoration', 'quality_check', 'hold',
  'dispatched', 'cancelled'
];

const stages: ProductionStage[] = [
  'cutting', 'sewing', 'embroidery', 'dtf',
  'finishing', 'quality_check', 'packing'
];

const inputClass =
  'mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 shadow-2xs transition focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20 disabled:bg-stone-100 disabled:text-stone-500';

const labelStage = (value: string) =>
  value.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const money = (amount: number) =>
  'LKR ' + amount.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const orderValue = (order: Order) => {
  const savedTotal = Number(order.total_lkr || 0);
  return savedTotal > 0
    ? savedTotal
    : Number(order.quantity || 0) * Number(order.unit_price_lkr || 0);
};

const orderBadgeClass = (status: OrderStatus) => {
  switch (status) {
    case 'quote':
      return 'bg-stone-100 text-stone-700 border-stone-200';
    case 'confirmed':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'cutting':
    case 'sewing':
    case 'decoration':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'quality_check':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'hold':
      return 'bg-orange-100 text-orange-900 border-orange-300';
    case 'dispatched':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'cancelled':
      return 'bg-red-50 text-red-700 border-red-200';
  }
};

export default function Home() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState('Checking session…');
  const [showStatusToast, setShowStatusToast] = useState(true);
  const [busy, setBusy] = useState(false);
  const [supabase, setSupabase] =
    useState<ReturnType<typeof createClient> | null>(null);

  const [page, setPage] = useState<
    'dashboard' | 'orders' | 'new-order' |
    'production' | 'new-task' | 'team' | 'finance' | 'inventory'
  >('dashboard');

  const [orders, setOrders] = useState<Order[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  // CUSTOMER ORDER FORM
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [savedCustomers, setSavedCustomers] = useState<Customer[]>([]);
  const [productName, setProductName] =
    useState('Premium Heavyweight T-shirt');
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

  // PRODUCTION
  const [tasks, setTasks] = useState<ProductionTask[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [taskOrder, setTaskOrder] = useState('');
  const [taskStage, setTaskStage] =
    useState<ProductionStage>('cutting');
  const [taskEmployee, setTaskEmployee] = useState('');
  const [taskQuantity, setTaskQuantity] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskProgress, setTaskProgress] =
    useState<Record<string, string>>({});

  // TEAM MANAGEMENT
  const [employeeName, setEmployeeName] = useState('');
  const [employeePhone, setEmployeePhone] = useState('');
  const [employeePosition, setEmployeePosition] =
    useState('General');
  const [editingEmployee, setEditingEmployee] =
    useState<string | null>(null);
  const [employeeSearch, setEmployeeSearch] = useState('');

  // FINANCE
  const [financeOrders, setFinanceOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [financeTab, setFinanceTab] = useState<'overview' | 'record' | 'reports'>('overview');

  // FINANCE REPORT FILTERS
  const todayDate = new Date().toLocaleDateString('en-CA');
  const currentMonth = todayDate.slice(0, 7);

  const [financeMonth, setFinanceMonth] = useState(currentMonth);
  const [financeStartDate, setFinanceStartDate] = useState(
    currentMonth + '-01'
  );
  const [financeEndDate, setFinanceEndDate] = useState(todayDate);

  // EXPENSE FORM
  const [expenseCategory, setExpenseCategory] = useState('Materials');
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseReference, setExpenseReference] = useState('');
  const [expenseDate, setExpenseDate] = useState(
    new Date().toLocaleDateString('en-CA')
  );

  // PAYMENT FORM
  const [paymentOrder, setPaymentOrder] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Bank transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(
    new Date().toLocaleDateString('en-CA')
  );

  const notify = (msg: string) => {
    setStatus(msg);
    setShowStatusToast(true);
  };

  const isManager =
    profile?.role === 'owner' || profile?.role === 'manager';

  const canUseFinance =
    profile?.role === 'owner' ||
    profile?.role === 'manager' ||
    profile?.role === 'finance';

  const totalQuantity = sizes.reduce(
    (sum, item) =>
      sum + Math.max(0, Number(item.quantity) || 0),
    0
  );

  const totalPrice =
    totalQuantity * Math.max(0, Number(unitPrice) || 0);

  // INITIAL CONNECTION
  useEffect(() => {
    try {
      setSupabase(createClient());
    } catch {
      notify('Setup required: check Supabase configuration.');
    }
  }, []);

  async function loadProfile() {
    if (!supabase) return;

    const {
      data: { user }
    } = await supabase.auth.getUser();

    if (!user) {
      setProfile(null);
      notify('Sign in with your TAMBRA team account.');
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('full_name,role,organization_id')
      .eq('id', user.id)
      .single();

    if (error || !data) {
      setProfile(null);
      notify(error ? error.message : 'Profile not found.');
      return;
    }

    setProfile(data as Profile);
    notify('Connected to the shared workspace.');
  }

  useEffect(() => {
    if (supabase) {
      loadProfile().catch(() => notify('Could not connect.'));
    }
  }, [supabase]);

  // Preload workspace telemetry upon sign in
  useEffect(() => {
    if (profile && supabase) {
      loadOrders();
      loadProduction();
      if (canUseFinance) loadFinance();
    }
  }, [profile, supabase]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    setBusy(true);
    notify('Signing in…');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      notify(error.message);
    } else {
      await loadProfile();
    }

    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;

    await supabase.auth.signOut();
    setProfile(null);
    setTasks([]);
    setEmployees([]);
    setOrders([]);
    setPayments([]);
    setFinanceOrders([]);
    setCustomers([]);
    setExpenses([]);
    setPage('dashboard');
    notify('You have signed out.');
  }

  // ORDERS
  async function loadOrders() {
    if (!supabase) return;

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      notify('Could not load orders: ' + error.message);
      return;
    }

    setOrders((data || []) as Order[]);
  }

  async function loadSavedCustomers() {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('customers')
      .select('id,name,phone')
      .order('name');
    if (error) {
      notify('Could not load customers: ' + error.message);
      return;
    }
    setSavedCustomers((data || []) as Customer[]);
  }

  useEffect(() => {
    if (profile && page === 'new-order') loadSavedCustomers();
  }, [profile, page]);

  function chooseCustomer(id: string) {
    const found = savedCustomers.find(c => c.id === id);
    setCustomerId(id);
    setCustomerName(found?.name || '');
    setCustomerPhone(found?.phone || '');
  }

  async function createOrder(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile) return;

    if (!customerName.trim() || !productName.trim()) {
      notify('Please enter a customer and product name.');
      return;
    }

    if (totalQuantity <= 0) {
      notify('Please enter at least one garment quantity.');
      return;
    }

    setBusy(true);
    notify('Saving order…');

    try {
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) throw new Error('Please sign in again.');

      let orderCustomerId = customerId;

      if (!orderCustomerId) {
        const { data: customer, error: customerError } =
          await supabase
            .from('customers')
            .insert({
              organization_id: profile.organization_id,
              name: customerName.trim(),
              phone: customerPhone.trim() || null
            })
            .select('id')
            .single();

        if (customerError) throw customerError;

        orderCustomerId = customer.id;
        setSavedCustomers(list => [...list, {
          id: customer.id,
          name: customerName.trim(),
          phone: customerPhone.trim() || null
        }]);
        setCustomerId(customer.id);
      }

      const orderNumber =
        'TMB-' +
        new Date().toISOString().replace(/\D/g, '').slice(0, 14);

      const { data: order, error: orderError } =
        await supabase
          .from('orders')
          .insert({
            organization_id: profile.organization_id,
            customer_id: orderCustomerId,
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

      notify('Order ' + orderNumber + ' saved successfully.');
      setCustomerId('');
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
      if (canUseFinance) await loadFinance();
      setPage('orders');

    } catch (error: unknown) {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : String(error);

      notify('ORDER ERROR: ' + message);
    }

    setBusy(false);
  }

  async function updateOrderStatus(
    id: string,
    newStatus: OrderStatus
  ) {
    if (!supabase) return;

    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      notify('Status update failed: ' + error.message);
    } else {
      notify('Order status updated to ' + labelStage(newStatus) + '.');
      await loadOrders();
      if (canUseFinance) await loadFinance();
    }
  }

  // TEAM MANAGEMENT
  async function loadEmployees() {
    if (!supabase || !profile || !isManager) return;

    const { data, error } = await supabase
      .from('employees')
      .select('*')
      .eq('organization_id', profile.organization_id)
      .order('created_at', { ascending: false });

    if (error) {
      notify('Could not load employees: ' + error.message);
      return;
    }

    setEmployees((data || []) as Employee[]);
  }

  async function openTeam() {
    if (!isManager) {
      notify('Only owners and managers can manage the team.');
      return;
    }

    setPage('team');
    await loadEmployees();
  }

  function resetEmployeeForm() {
    setEmployeeName('');
    setEmployeePhone('');
    setEmployeePosition('General');
    setEditingEmployee(null);
  }

  async function saveEmployee(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile || !isManager) return;

    if (!employeeName.trim()) {
      notify('Please enter the employee name.');
      return;
    }

    if (!employeePosition.trim()) {
      notify('Please enter a job position.');
      return;
    }

    setBusy(true);
    notify(editingEmployee ? 'Updating employee…' : 'Adding employee…');

    const employeeData = {
      full_name: employeeName.trim(),
      phone: employeePhone.trim() || null,
      job_position: employeePosition.trim()
    };

    let error;

    if (editingEmployee) {
      const result = await supabase
        .from('employees')
        .update(employeeData)
        .eq('id', editingEmployee)
        .eq('organization_id', profile.organization_id);

      error = result.error;
    } else {
      const result = await supabase
        .from('employees')
        .insert({
          ...employeeData,
          organization_id: profile.organization_id,
          active: true
        });

      error = result.error;
    }

    if (error) {
      notify('EMPLOYEE ERROR: ' + error.message);
    } else {
      notify(
        editingEmployee
          ? 'Employee updated successfully.'
          : 'Employee added successfully.'
      );
      resetEmployeeForm();
      await loadEmployees();
    }

    setBusy(false);
  }

  function startEditEmployee(employee: Employee) {
    setEmployeeName(employee.full_name);
    setEmployeePhone(employee.phone || '');
    setEmployeePosition(employee.job_position);
    setEditingEmployee(employee.id);
    notify('Editing ' + employee.full_name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function toggleEmployeeActive(employee: Employee) {
    if (!supabase || !profile || !isManager) return;

    const { error } = await supabase
      .from('employees')
      .update({ active: !employee.active })
      .eq('id', employee.id)
      .eq('organization_id', profile.organization_id);

    if (error) {
      notify('Employee status update failed: ' + error.message);
    } else {
      notify(
        employee.active
          ? 'Employee deactivated.'
          : 'Employee activated.'
      );
      await loadEmployees();
    }
  }

  // PRODUCTION
  async function loadProduction() {
    if (!supabase || !profile) return;

    const { data: taskData, error: taskError } =
      await supabase
        .from('production_tasks')
        .select('*')
        .order('created_at', { ascending: false });

    if (taskError) {
      notify('Could not load production tasks: ' + taskError.message);
      return;
    }

    setTasks((taskData || []) as ProductionTask[]);

    if (isManager) {
      const { data: employeeData, error: employeeError } =
        await supabase
          .from('employees')
          .select('*')
          .eq('organization_id', profile.organization_id)
          .eq('active', true)
          .order('full_name');

      if (employeeError) {
        setEmployees([]);
      } else {
        setEmployees((employeeData || []) as Employee[]);
      }
    } else {
      setEmployees([]);
    }
  }

  async function openProduction() {
    setPage('production');
    await loadOrders();
    await loadProduction();
    notify('Production floor synced.');
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile || !isManager) return;

    if (!taskOrder) {
      notify('Please select an order.');
      return;
    }

    const quantity = Number(taskQuantity);

    if (!quantity || quantity <= 0) {
      notify('Enter a valid planned quantity.');
      return;
    }

    const selectedOrder = orders.find(o => o.id === taskOrder);

    if (selectedOrder && quantity > selectedOrder.quantity) {
      notify('Task quantity cannot exceed the order quantity.');
      return;
    }

    setBusy(true);
    notify('Creating production task…');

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
      notify('TASK ERROR: ' + error.message);
    } else {
      notify('Production task created successfully.');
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

  async function saveTaskProgress(task: ProductionTask) {
    if (!supabase || !isManager) return;

    if (task.status === 'blocked') {
      notify('Resume this task before changing its progress.');
      return;
    }

    const completed = Number(taskProgress[task.id]);

    if (
      !Number.isInteger(completed) ||
      completed < 0 ||
      completed > task.planned_quantity
    ) {
      notify(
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
      notify('Task update failed: ' + error.message);
    } else {
      notify('Production progress updated.');
      await loadProduction();
    }
  }

  async function toggleTaskBlocked(task: ProductionTask) {
    if (!supabase || !isManager) return;

    if (task.status === 'done') {
      notify('Completed tasks cannot be blocked.');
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
      notify('Task status update failed: ' + error.message);
    } else {
      notify(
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

  const filteredEmployees = employees.filter(employee =>
    employee.full_name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
    employee.job_position.toLowerCase().includes(employeeSearch.toLowerCase()) ||
    (employee.phone || '').includes(employeeSearch)
  );

  // FINANCE
  async function loadFinance() {
    if (!supabase || !profile || !canUseFinance) return;

    const [
      orderResult,
      customerResult,
      paymentResult,
      expenseResult
    ] = await Promise.all([
      supabase
        .from('orders')
        .select('id,order_number,product_name,quantity,total_lkr,unit_price_lkr,customer_id,created_at,status')
        .eq('organization_id', profile.organization_id)
        .order('created_at', { ascending: false }),

      supabase
        .from('customers')
        .select('id,name,phone')
        .eq('organization_id', profile.organization_id)
        .order('name'),

      supabase
        .from('payments')
        .select('*')
        .eq('organization_id', profile.organization_id)
        .order('received_at', { ascending: false }),

      supabase
        .from('expenses')
        .select('*')
        .eq('organization_id', profile.organization_id)
        .order('expense_date', { ascending: false })
    ]);

    if (orderResult.error) {
      notify('Could not load Finance orders: ' + orderResult.error.message);
      return;
    }

    if (customerResult.error) {
      notify('Could not load customers: ' + customerResult.error.message);
      return;
    }

    if (paymentResult.error) {
      notify('Could not load payments: ' + paymentResult.error.message);
      return;
    }

    if (expenseResult.error) {
      notify('Could not load expenses: ' + expenseResult.error.message);
      return;
    }

    setFinanceOrders((orderResult.data || []) as Order[]);
    setCustomers((customerResult.data || []) as Customer[]);
    setPayments((paymentResult.data || []) as Payment[]);
    setExpenses((expenseResult.data || []) as Expense[]);
  }

  async function openFinance() {
    if (!canUseFinance) {
      notify('You do not have permission to access Finance.');
      return;
    }

    setPage('finance');
    await loadFinance();
    notify('Finance ledger synced.');
  }

  function getCustomerName(id: string | null) {
    if (!id) return 'Customer not available';
    return customers.find(c => c.id === id)?.name || 'Customer';
  }

  function getPaidAmount(orderId: string) {
    return payments
      .filter(p => p.order_id === orderId)
      .reduce((sum, p) => sum + Number(p.amount_lkr || 0), 0);
  }

  function getBalance(order: Order) {
    return Math.max(0, orderValue(order) - getPaidAmount(order.id));
  }

  const billableOrders = financeOrders.filter(
    order => order.status !== 'quote' && order.status !== 'cancelled'
  );

  const totalOrderValue = billableOrders.reduce(
    (sum, order) => sum + orderValue(order), 0
  );

  const totalReceived = payments.reduce(
    (sum, payment) => sum + Number(payment.amount_lkr || 0), 0
  );

  const totalOutstanding = billableOrders.reduce(
    (sum, order) => sum + getBalance(order), 0
  );

  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount_lkr || 0), 0
  );

  const estimatedCashSurplus = totalReceived - totalExpenses;

  // MONTHLY FINANCE SUMMARY
  const monthlyPayments = payments
    .filter(payment => payment.received_at?.slice(0, 7) === financeMonth)
    .reduce((sum, payment) => sum + Number(payment.amount_lkr || 0), 0);

  const monthlyExpenses = expenses
    .filter(expense => expense.expense_date?.slice(0, 7) === financeMonth)
    .reduce((sum, expense) => sum + Number(expense.amount_lkr || 0), 0);

  const monthlyCashMovement = monthlyPayments - monthlyExpenses;

  // DATE RANGE REPORTS
  const validFinanceDateRange =
    Boolean(financeStartDate) &&
    Boolean(financeEndDate) &&
    financeStartDate <= financeEndDate;

  const filteredPayments = validFinanceDateRange
    ? payments.filter(payment => {
        const date = payment.received_at?.slice(0, 10);
        return Boolean(date) &&
          date >= financeStartDate &&
          date <= financeEndDate;
      })
    : [];

  const filteredExpenses = validFinanceDateRange
    ? expenses.filter(expense =>
        expense.expense_date >= financeStartDate &&
        expense.expense_date <= financeEndDate
      )
    : [];

  const filteredPaymentTotal = filteredPayments.reduce(
    (sum, payment) => sum + Number(payment.amount_lkr || 0),
    0
  );

  const filteredExpenseTotal = filteredExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount_lkr || 0),
    0
  );

  const expenseCategoryTotals = expenseCategories
    .map(category => ({
      category,
      total: filteredExpenses
        .filter(expense => expense.category === category)
        .reduce(
          (sum, expense) => sum + Number(expense.amount_lkr || 0),
          0
        )
    }))
    .filter(item => item.total > 0)
    .sort((a, b) => b.total - a.total);

  // CSV HELPERS
  function csvCell(value: string | number | null | undefined) {
    const text = String(value ?? '');
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function downloadCsv(
    filename: string,
    headers: string[],
    rows: (string | number | null | undefined)[][]
  ) {
    const csv = [
      headers.map(csvCell).join(','),
      ...rows.map(row => row.map(csvCell).join(','))
    ].join('\r\n');

    const blob = new Blob(
      ['\uFEFF' + csv],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  function downloadPaymentReport() {
    if (!validFinanceDateRange || filteredPayments.length === 0) return;

    const rows = filteredPayments.map(payment => {
      const order = financeOrders.find(
        item => item.id === payment.order_id
      );

      return [
        payment.received_at?.slice(0, 10) || '',
        order?.order_number || 'Order unavailable',
        getCustomerName(payment.customer_id),
        payment.method,
        Number(payment.amount_lkr || 0).toFixed(2),
        payment.reference || ''
      ];
    });

    downloadCsv(
      `tambra-payments-${financeStartDate}-to-${financeEndDate}.csv`,
      ['Date', 'Order Number', 'Customer', 'Method', 'Amount LKR', 'Reference'],
      rows
    );
  }

  function downloadExpenseReport() {
    if (!validFinanceDateRange || filteredExpenses.length === 0) return;

    const rows = filteredExpenses.map(expense => [
      expense.expense_date,
      expense.category,
      expense.description,
      Number(expense.amount_lkr || 0).toFixed(2),
      expense.reference || ''
    ]);

    downloadCsv(
      `tambra-expenses-${financeStartDate}-to-${financeEndDate}.csv`,
      ['Date', 'Category', 'Description', 'Amount LKR', 'Reference'],
      rows
    );
  }

  // TAMBRA FINANCIAL PDF REPORT
  function downloadFinancialPdf() {
    if (!validFinanceDateRange) {
      notify('Please select a valid report date range.');
      return;
    }

    const escapeHtml = (value: unknown) =>
      String(value ?? '').replace(/[&<>"']/g, char => {
        const entities: Record<string, string> = {
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        };
        return entities[char];
      });

    const paymentRows = filteredPayments.map(payment => {
      const order = financeOrders.find(
        item => item.id === payment.order_id
      );

      return `
        <tr>
          <td>${escapeHtml(payment.received_at?.slice(0, 10))}</td>
          <td>${escapeHtml(order?.order_number || 'Unavailable')}</td>
          <td>${escapeHtml(getCustomerName(payment.customer_id))}</td>
          <td>${escapeHtml(payment.method)}</td>
          <td class="amount">${money(Number(payment.amount_lkr || 0))}</td>
          <td>${escapeHtml(payment.reference || '-')}</td>
        </tr>
      `;
    }).join('');

    const expenseRows = filteredExpenses.map(expense => `
      <tr>
        <td>${escapeHtml(expense.expense_date)}</td>
        <td>${escapeHtml(expense.category)}</td>
        <td>${escapeHtml(expense.description)}</td>
        <td class="amount">${money(Number(expense.amount_lkr || 0))}</td>
        <td>${escapeHtml(expense.reference || '-')}</td>
      </tr>
    `).join('');

    const categoryRows = expenseCategoryTotals.map(item => `
      <tr>
        <td>${escapeHtml(item.category)}</td>
        <td class="amount">${money(item.total)}</td>
        <td class="amount">
          ${filteredExpenseTotal > 0
            ? ((item.total / filteredExpenseTotal) * 100).toFixed(1)
            : '0.0'}%
        </td>
      </tr>
    `).join('');

    const outstandingRows = financeOrders
      .filter(order => billableOrders.includes(order) && getBalance(order) > 0)
      .map(order => `
        <tr>
          <td>${escapeHtml(order.order_number)}</td>
          <td>${escapeHtml(getCustomerName(order.customer_id || null))}</td>
          <td>${escapeHtml(order.product_name || 'Garment order')}</td>
          <td class="amount">${money(orderValue(order))}</td>
          <td class="amount">${money(getPaidAmount(order.id))}</td>
          <td class="amount">${money(getBalance(order))}</td>
        </tr>
      `).join('');

    const reportHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>TAMBRA Financial Report</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            color: #292524;
            padding: 25px;
            font-size: 12px;
          }
          h1 {
            margin: 0;
            font-size: 28px;
            letter-spacing: 4px;
          }
          h2 {
            font-size: 17px;
            margin-top: 30px;
            border-bottom: 2px solid #92400e;
            padding-bottom: 7px;
          }
          .subtitle {
            color: #78716c;
            margin-top: 5px;
          }
          .summary {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 10px;
            margin-top: 22px;
          }
          .summary-card {
            border: 1px solid #d6d3d1;
            border-radius: 8px;
            padding: 12px;
          }
          .summary-card p {
            margin: 0 0 8px;
            color: #78716c;
          }
          .summary-card strong {
            font-size: 15px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
          }
          th, td {
            border: 1px solid #d6d3d1;
            padding: 8px;
            text-align: left;
          }
          th {
            background: #f5f5f4;
          }
          .amount {
            text-align: right;
            white-space: nowrap;
          }
          .note {
            margin-top: 20px;
            color: #78716c;
            font-size: 10px;
          }
          .empty {
            color: #78716c;
            padding: 10px 0;
          }
          @media print {
            body { padding: 0; }
            h2 { break-after: avoid; }
            tr, .summary-card { break-inside: avoid; }
            @page {
              size: A4 landscape;
              margin: 12mm;
            }
          }
        </style>
      </head>
      <body>
        <h1>TAMBRA</h1>
        <p class="subtitle">PRODUCTION OS · FINANCIAL REPORT</p>

        <p>
          <strong>Report period:</strong>
          ${escapeHtml(financeStartDate)} to ${escapeHtml(financeEndDate)}
        </p>
        <p>
          <strong>Generated:</strong>
          ${escapeHtml(new Date().toLocaleString('en-LK'))}
        </p>

        <div class="summary">
          <div class="summary-card">
            <p>Payments received in selected period</p>
            <strong>${money(filteredPaymentTotal)}</strong>
          </div>
          <div class="summary-card">
            <p>Expenses in selected period</p>
            <strong>${money(filteredExpenseTotal)}</strong>
          </div>
          <div class="summary-card">
            <p>Cash movement in selected period</p>
            <strong>${money(filteredPaymentTotal - filteredExpenseTotal)}</strong>
          </div>
          <div class="summary-card">
            <p>Total order value</p>
            <strong>${money(totalOrderValue)}</strong>
          </div>
          <div class="summary-card">
            <p>Total payments received</p>
            <strong>${money(totalReceived)}</strong>
          </div>
          <div class="summary-card">
            <p>Current outstanding balance</p>
            <strong>${money(totalOutstanding)}</strong>
          </div>
        </div>

        <h2>Expense Category Breakdown</h2>
        ${categoryRows
          ? `<table>
              <thead><tr>
                <th>Category</th>
                <th class="amount">Total</th>
                <th class="amount">Percentage</th>
              </tr></thead>
              <tbody>${categoryRows}</tbody>
            </table>`
          : '<p class="empty">No expenses in this period.</p>'}

        <h2>Customer Outstanding Balances</h2>
        ${outstandingRows
          ? `<table>
              <thead><tr>
                <th>Order</th><th>Customer</th><th>Product</th>
                <th class="amount">Order Total</th>
                <th class="amount">Paid</th>
                <th class="amount">Outstanding</th>
              </tr></thead>
              <tbody>${outstandingRows}</tbody>
            </table>`
          : '<p class="empty">No outstanding customer balances.</p>'}

        <h2>Payment Details</h2>
        ${paymentRows
          ? `<table>
              <thead><tr>
                <th>Date</th><th>Order</th><th>Customer</th>
                <th>Method</th><th class="amount">Amount</th><th>Reference</th>
              </tr></thead>
              <tbody>${paymentRows}</tbody>
            </table>`
          : '<p class="empty">No payments in this period.</p>'}

        <h2>Expense Details</h2>
        ${expenseRows
          ? `<table>
              <thead><tr>
                <th>Date</th><th>Category</th><th>Description</th>
                <th class="amount">Amount</th><th>Reference</th>
              </tr></thead>
              <tbody>${expenseRows}</tbody>
            </table>`
          : '<p class="empty">No expenses in this period.</p>'}

        <p class="note">
          Cash movement means payments received minus recorded expenses.
          It is not the same as accounting profit.
          Outstanding balances show the current position across all loaded orders.
        </p>
      </body>
      </html>
    `;

    const reportWindow = window.open('', '_blank');

    if (!reportWindow) {
      notify('The PDF window was blocked. Allow pop-ups and try again.');
      return;
    }

    reportWindow.document.open();
    reportWindow.document.write(reportHtml);
    reportWindow.document.close();

    reportWindow.onload = () => {
      reportWindow.focus();
      reportWindow.print();
    };

    notify('Financial report opened. Choose Save as PDF.');
  }

  // PRODUCTION TASK PDF
  async function downloadTaskPdf(task: ProductionTask) {
    const win = window.open('', '_blank');
    if (!win || !supabase) {
      win?.close();
      notify('The PDF window was blocked. Allow pop-ups and try again.');
      return;
    }

    const order = getOrder(task);
    const { data: sizeData, error } = await supabase
      .from('order_items')
      .select('size_label,quantity')
      .eq('order_id', task.order_id);

    const esc = (v: unknown) =>
      String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

    const sizesList = error
      ? 'Could not load sizes. Please ask your supervisor.'
      : (sizeData || []).map(i => `${i.size_label}: ${i.quantity}`).join(', ') || '-';

    const rows = [
      ['Task number', task.id.slice(0, 8).toUpperCase()],
      ['Employee', getEmployeeName(task.assigned_to)],
      ['Order', order?.order_number],
      ['Product', order?.product_name || 'Garment order'],
      ['Stage', labelStage(task.stage)],
      ['Task quantity', `${task.planned_quantity} pieces`],
      ['Completed', `${task.completed_quantity} pieces`],
      ['Sizes (whole order)', sizesList],
      ['Instructions', task.notes || '-'],
      ['Due date', order?.due_date || '-'],
      ['Status', labelStage(task.status)]
    ];

    win.document.write(`<!doctype html><html><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>TAMBRA-task-${esc(task.id.slice(0, 8))}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 16px; }
        table { width: 100%; border-collapse: collapse; }
        td { border: 1px solid #aaa; padding: 10px; white-space: pre-wrap; }
        td:first-child { width: 35%; font-weight: bold; }
        @page { size: A4; margin: 14mm; }
      </style></head><body>
      <h1>TAMBRA task sheet</h1>
      <table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
      </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  }

  // RECORD CUSTOMER PAYMENT
  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile || !canUseFinance) return;

    const selectedOrder = financeOrders.find(o => o.id === paymentOrder);
    const amount = Number(paymentAmount);

    if (!selectedOrder) {
      notify('Please select an order.');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      notify('Enter a valid payment amount.');
      return;
    }

    const balance = getBalance(selectedOrder);

    if (amount > balance) {
      notify(
        'Payment cannot exceed the outstanding balance of ' +
        money(balance)
      );
      return;
    }

    if (!paymentDate) {
      notify('Please select the payment date.');
      return;
    }

    setBusy(true);
    notify('Saving customer payment…');

    try {
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) throw new Error('Please sign in again.');

      const { error } = await supabase
        .from('payments')
        .insert({
          organization_id: profile.organization_id,
          order_id: selectedOrder.id,
          customer_id: selectedOrder.customer_id || null,
          amount_lkr: amount,
          method: paymentMethod,
          reference: paymentReference.trim() || null,
          received_at: new Date(
            paymentDate + 'T12:00:00'
          ).toISOString(),
          recorded_by: user.id
        });

      if (error) throw error;

      setPaymentAmount('');
      setPaymentReference('');
      setPaymentOrder('');
      notify('Payment recorded successfully.');

      await loadFinance();
    } catch (error: unknown) {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : String(error);

      notify('PAYMENT ERROR: ' + message);
    }

    setBusy(false);
  }

  // RECORD EXPENSE
  async function recordExpense(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile || !canUseFinance) return;

    const amount = Number(expenseAmount);

    if (!expenseDescription.trim()) {
      notify('Please enter an expense description.');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      notify('Enter a valid expense amount.');
      return;
    }

    if (!expenseDate) {
      notify('Please select the expense date.');
      return;
    }

    setBusy(true);
    notify('Saving expense…');

    try {
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) throw new Error('Please sign in again.');

      const { error } = await supabase
        .from('expenses')
        .insert({
          organization_id: profile.organization_id,
          category: expenseCategory,
          description: expenseDescription.trim(),
          amount_lkr: amount,
          expense_date: expenseDate,
          reference: expenseReference.trim() || null,
          recorded_by: user.id
        });

      if (error) throw error;

      setExpenseDescription('');
      setExpenseAmount('');
      setExpenseReference('');
      setExpenseCategory('Materials');

      notify('Expense recorded successfully.');

      await loadFinance();
    } catch (error: unknown) {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : String(error);

      notify('EXPENSE ERROR: ' + message);
    }

    setBusy(false);
  }

  // DERIVED TELEMETRY
  const activeOrdersCount = orders.filter(
    o => !['dispatched', 'cancelled', 'quote'].includes(o.status)
  ).length;

  const blockedTasksCount = tasks.filter(t => t.status === 'blocked').length;
  const activeFloorPieces = tasks
    .filter(t => t.status !== 'done')
    .reduce((sum, t) => sum + Math.max(0, t.planned_quantity - t.completed_quantity), 0);

  const filteredOrders = orders.filter(order => {
    const matchesSearch =
      order.order_number.toLowerCase().includes(orderSearch.toLowerCase()) ||
      (order.product_name || '').toLowerCase().includes(orderSearch.toLowerCase()) ||
      (order.fabric_colour || '').toLowerCase().includes(orderSearch.toLowerCase());
    const matchesStatus =
      orderStatusFilter === 'all' || order.status === orderStatusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredTasks = tasks.filter(task => {
    if (stageFilter === 'all') return true;
    if (stageFilter === 'blocked') return task.status === 'blocked';
    return task.stage === stageFilter;
  });

  // LOGIN SCREEN
  if (!profile) {
    return (
      <main className="min-h-screen bg-stone-950 text-stone-100 flex flex-col justify-between relative overflow-hidden">
        {/* Ambient copper glow */}
        <div className="pointer-events-none absolute -top-40 -right-40 h-96 w-96 rounded-full bg-amber-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-amber-800/10 blur-3xl" />

        <header className="px-6 py-5 md:px-12 flex items-center justify-between border-b border-stone-900">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-gradient-to-br from-amber-600 to-amber-800 p-2.5 shadow-lg shadow-amber-950/50">
              <Factory size={20} className="text-white" />
            </div>
            <div>
              <p className="font-bold tracking-[0.24em] text-sm text-white">TAMBRA</p>
              <p className="text-[11px] font-mono text-stone-400">PRODUCTION OS · V2.0</p>
            </div>
          </div>

          <span className="text-xs font-mono rounded-full border border-stone-800 bg-stone-900/80 px-3.5 py-1 text-stone-300">
            SRI LANKA · LKR
          </span>
        </header>

        <section className="max-w-md w-full mx-auto px-5 py-12 z-10">
          <div className="bg-stone-900/90 backdrop-blur-md border border-stone-800 rounded-3xl p-7 md:p-8 shadow-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 border border-amber-500/20 px-3 py-1 text-xs font-medium text-amber-400 mb-5">
              <ShieldCheck size={14} /> Atelier Operations Portal
            </div>

            <h1 className="text-2xl font-semibold text-white tracking-tight">
              Sign in to workspace
            </h1>
            <p className="text-sm text-stone-400 mt-1.5 mb-6">
              Access orders, floor queues, team rosters, and LKR ledgers.
            </p>

            <form onSubmit={signIn} className="space-y-4">
              <label className="block text-xs font-medium uppercase tracking-wider text-stone-400">
                Work Email
                <input
                  required
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@tambra.lk"
                  className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-white placeholder-stone-600 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </label>

              <label className="block text-xs font-medium uppercase tracking-wider text-stone-400">
                Password
                <input
                  required
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-white placeholder-stone-600 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </label>

              <button
                disabled={busy || !supabase}
                className="w-full rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white py-3 text-sm font-semibold shadow-lg shadow-amber-950/50 transition disabled:opacity-50 mt-2"
              >
                {busy ? 'Authenticating…' : 'Enter Production OS'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-stone-800/80 flex items-center gap-2 text-xs text-stone-400">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              <span>{status}</span>
            </div>
          </div>
        </section>

        <footer className="px-6 py-4 text-center text-xs text-stone-600 font-mono">
          TAMBRA APPAREL MANUFACTURING SYSTEMS
        </footer>
      </main>
    );
  }

  // AUTHENTICATED WORKSPACE SHELL
  const navItems = [
    {
      id: 'dashboard' as const,
      label: 'Command Center',
      icon: LayoutDashboard,
      badge: null,
      onClick: () => setPage('dashboard'),
      visible: true
    },
    {
      id: 'orders' as const,
      label: 'Orders',
      icon: ClipboardList,
      badge: activeOrdersCount > 0 ? String(activeOrdersCount) : null,
      onClick: () => { setPage('orders'); loadOrders(); },
      visible: true
    },
    {
      id: 'production' as const,
      label: 'Production Floor',
      icon: Factory,
      badge: blockedTasksCount > 0 ? `${blockedTasksCount} !` : tasks.length > 0 ? String(tasks.length) : null,
      badgeAlert: blockedTasksCount > 0,
      onClick: openProduction,
      visible: true
    },
    {
      id: 'team' as const,
      label: 'Team Roster',
      icon: Users,
      badge: null,
      onClick: openTeam,
      visible: isManager
    },
    {
      id: 'finance' as const,
      label: 'Finance & LKR',
      icon: Wallet,
      badge: null,
      onClick: openFinance,
      visible: canUseFinance
    },
    {
      id: 'inventory' as const,
      label: 'Inventory',
      icon: Package,
      badge: 'Soon',
      onClick: () => setPage('inventory'),
      visible: true
    }
  ].filter(item => item.visible);

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-stone-900 flex flex-col lg:flex-row">

      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-stone-950 text-stone-200 border-r border-stone-900 z-30">
        <div className="px-6 py-6 flex items-center gap-3 border-b border-stone-900">
          <div className="rounded-xl bg-gradient-to-br from-amber-600 to-amber-800 p-2.5 shadow-md">
            <Factory size={20} className="text-white" />
          </div>
          <div>
            <p className="font-bold tracking-[0.22em] text-sm text-white">TAMBRA</p>
            <p className="text-[11px] font-mono text-stone-400">PRODUCTION OS · 2.0</p>
          </div>
        </div>

        <div className="px-4 py-5 flex-1 space-y-1.5 overflow-y-auto">
          <p className="px-3 text-[11px] font-mono uppercase tracking-wider text-stone-500 mb-2">
            Operations
          </p>
          {navItems.map(item => {
            const active =
              page === item.id ||
              (item.id === 'orders' && page === 'new-order') ||
              (item.id === 'production' && page === 'new-task');

            return (
              <button
                key={item.id}
                onClick={item.onClick}
                className={
                  'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ' +
                  (active
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-stone-400 hover:bg-stone-900 hover:text-stone-100')
                }
              >
                <span className="flex items-center gap-3">
                  <item.icon size={18} />
                  {item.label}
                </span>
                {item.badge && (
                  <span className={
                    'text-[11px] font-mono px-2 py-0.5 rounded-full ' +
                    (item.badgeAlert
                      ? 'bg-red-500 text-white font-semibold'
                      : active
                        ? 'bg-amber-800 text-amber-100'
                        : 'bg-stone-800 text-stone-300')
                  }>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* USER PROFILE CARD */}
        <div className="p-4 border-t border-stone-900 bg-stone-950/90">
          <div className="rounded-xl bg-stone-900/90 border border-stone-800 p-3.5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {profile.full_name || 'Team Member'}
                </p>
                <p className="text-[11px] font-mono uppercase text-amber-400 mt-0.5">
                  {profile.role} · LKR
                </p>
              </div>
              <button
                onClick={signOut}
                title="Sign out"
                className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* MOBILE TOP HEADER & NAV */}
      <header className="lg:hidden bg-stone-950 text-white sticky top-0 z-30 border-b border-stone-800">
        <div className="px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-amber-700 p-1.5">
              <Factory size={18} />
            </div>
            <div>
              <p className="font-bold tracking-[0.2em] text-sm">TAMBRA</p>
              <p className="text-[10px] font-mono text-stone-400 uppercase">
                {profile.role} · SRI LANKA
              </p>
            </div>
          </div>

          <button
            onClick={signOut}
            className="flex items-center gap-1.5 rounded-lg border border-stone-700 px-2.5 py-1.5 text-xs text-stone-300"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>

        <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 no-scrollbar">
          {navItems.map(item => {
            const active =
              page === item.id ||
              (item.id === 'orders' && page === 'new-order') ||
              (item.id === 'production' && page === 'new-task');
            return (
              <button
                key={item.id}
                onClick={item.onClick}
                className={
                  'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ' +
                  (active
                    ? 'bg-amber-600 text-white'
                    : 'bg-stone-900 text-stone-400')
                }
              >
                <item.icon size={14} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* MAIN CONTENT CANVAS */}
      <main className="flex-1 lg:pl-68">
        <div className="max-w-6xl mx-auto px-4 py-6 md:px-8 md:py-8">

          {/* =========================================================
              1. COMMAND CENTER (DASHBOARD)
             ========================================================= */}
          {page === 'dashboard' && (
            <div className="space-y-6">
              {/* TOP HERO BANNER */}
              <div className="rounded-3xl bg-stone-950 text-white p-6 md:p-8 relative overflow-hidden border border-stone-800 shadow-sm">
                <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-amber-600/15 blur-3xl" />
                <div className="relative flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-mono text-amber-300 mb-3">
                      <Sparkles size={13} /> LIVE ATELIER TELEMETRY
                    </div>
                    <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
                      Welcome back{profile.full_name ? ', ' + profile.full_name : ''}
                    </h1>
                    <p className="text-sm text-stone-400 mt-1">
                      {activeOrdersCount} active orders · {activeFloorPieces} pieces currently queued on the floor
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={() => setPage('new-order')}
                      className="flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white px-4 py-2.5 text-sm font-medium transition shadow-sm"
                    >
                      <Plus size={16} /> New Order
                    </button>
                    {isManager && (
                      <button
                        onClick={() => { openProduction().then(() => setPage('new-task')); }}
                        className="flex items-center gap-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-700 px-4 py-2.5 text-sm font-medium transition"
                      >
                        <Scissors size={16} /> Assign Floor Task
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* KPI METRIC STRIP */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  onClick={() => setPage('orders')}
                  className="text-left bg-white border border-stone-200/90 hover:border-amber-600 rounded-2xl p-4.5 transition group"
                >
                  <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
                    <span>Active Orders</span>
                    <ClipboardList size={16} className="text-amber-700" />
                  </div>
                  <p className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-stone-900 mt-2">
                    {activeOrdersCount}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 group-hover:text-amber-800 flex items-center gap-1">
                    {orders.length} total recorded <ChevronRight size={13} />
                  </p>
                </button>

                <button
                  onClick={openProduction}
                  className="text-left bg-white border border-stone-200/90 hover:border-amber-600 rounded-2xl p-4.5 transition group"
                >
                  <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
                    <span>Pieces on Floor</span>
                    <Factory size={16} className="text-amber-700" />
                  </div>
                  <p className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-stone-900 mt-2">
                    {activeFloorPieces}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 group-hover:text-amber-800 flex items-center gap-1">
                    Across {tasks.filter(t => t.status !== 'done').length} open tasks <ChevronRight size={13} />
                  </p>
                </button>

                <button
                  onClick={() => { setStageFilter('blocked'); openProduction(); }}
                  className={
                    'text-left border rounded-2xl p-4.5 transition group ' +
                    (blockedTasksCount > 0
                      ? 'bg-red-50/70 border-red-200 hover:border-red-500'
                      : 'bg-white border-stone-200/90 hover:border-amber-600')
                  }
                >
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className={blockedTasksCount > 0 ? 'text-red-800' : 'text-stone-500'}>
                      Blocked Tasks
                    </span>
                    <AlertTriangle size={16} className={blockedTasksCount > 0 ? 'text-red-600' : 'text-stone-400'} />
                  </div>
                  <p className={
                    'text-2xl md:text-3xl font-bold font-mono tabular-nums mt-2 ' +
                    (blockedTasksCount > 0 ? 'text-red-700' : 'text-stone-900')
                  }>
                    {blockedTasksCount}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 flex items-center gap-1">
                    {blockedTasksCount > 0 ? 'Requires floor attention' : 'All lines moving'} <ChevronRight size={13} />
                  </p>
                </button>

                {canUseFinance ? (
                  <button
                    onClick={openFinance}
                    className="text-left bg-white border border-stone-200/90 hover:border-amber-600 rounded-2xl p-4.5 transition group"
                  >
                    <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
                      <span>Outstanding LKR</span>
                      <Wallet size={16} className="text-amber-700" />
                    </div>
                    <p className="text-xl md:text-2xl font-bold font-mono tabular-nums text-stone-900 mt-2 truncate">
                      {money(totalOutstanding)}
                    </p>
                    <p className="text-xs text-emerald-700 mt-1 flex items-center gap-1">
                      Surplus: {money(estimatedCashSurplus)}
                    </p>
                  </button>
                ) : (
                  <div className="bg-white border border-stone-200/90 rounded-2xl p-4.5">
                    <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
                      <span>Completed Tasks</span>
                      <CheckCircle2 size={16} className="text-emerald-600" />
                    </div>
                    <p className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-stone-900 mt-2">
                      {tasks.filter(t => t.status === 'done').length}
                    </p>
                    <p className="text-xs text-stone-500 mt-1">
                      Finished stage runs
                    </p>
                  </div>
                )}
              </div>

              {/* STAGE PIPELINE BREAKDOWN */}
              <div className="bg-white border border-stone-200/90 rounded-2xl p-5 md:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-semibold text-base text-stone-900">
                      Production Stage Load
                    </h2>
                    <p className="text-xs text-stone-500">
                      Active garment pieces distributed by manufacturing stage
                    </p>
                  </div>
                  <button
                    onClick={openProduction}
                    className="text-xs font-medium text-amber-800 hover:underline flex items-center gap-1"
                  >
                    Open Floor <ChevronRight size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                  {stages.map(st => {
                    const stageTasks = tasks.filter(t => t.stage === st && t.status !== 'done');
                    const pieces = stageTasks.reduce(
                      (s, t) => s + Math.max(0, t.planned_quantity - t.completed_quantity),
                      0
                    );
                    return (
                      <button
                        key={st}
                        onClick={() => { setStageFilter(st); openProduction(); }}
                        className="rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-amber-50/60 hover:border-amber-400 p-3 text-left transition"
                      >
                        <p className="text-[11px] font-medium text-stone-500 truncate">
                          {labelStage(st)}
                        </p>
                        <p className="text-lg font-bold font-mono tabular-nums text-stone-900 mt-1">
                          {pieces} <span className="text-xs font-normal text-stone-400">pcs</span>
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {stageTasks.length} {stageTasks.length === 1 ? 'task' : 'tasks'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* RECENT ORDERS TABLE */}
              <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-base text-stone-900">Recent Customer Orders</h2>
                    <p className="text-xs text-stone-500">Latest garment runs logged into TAMBRA</p>
                  </div>
                  <button
                    onClick={() => setPage('orders')}
                    className="text-xs font-medium text-amber-800 hover:underline flex items-center gap-1"
                  >
                    View all ({orders.length}) <ChevronRight size={14} />
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="p-8 text-center text-sm text-stone-500">
                    No orders yet. Click <strong>New Order</strong> above to start your first run.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-mono uppercase tracking-wider text-stone-500">
                          <th className="py-3 px-5">Order #</th>
                          <th className="py-3 px-4">Garment & Colour</th>
                          <th className="py-3 px-4 text-right">Qty</th>
                          <th className="py-3 px-4 text-right">Value (LKR)</th>
                          <th className="py-3 px-5 text-right">Stage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-sm">
                        {orders.slice(0, 6).map(order => (
                          <tr key={order.id} className="hover:bg-stone-50/80 transition">
                            <td className="py-3.5 px-5 font-mono text-xs font-semibold text-stone-900">
                              {order.order_number}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-stone-900">{order.product_name || 'Garment order'}</p>
                              <p className="text-xs text-stone-500">{order.fabric_colour || 'Standard colour'}</p>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-stone-700">
                              {order.quantity} pcs
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-stone-900">
                              {money(orderValue(order))}
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${orderBadgeClass(order.status)}`}>
                                {labelStage(order.status)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =========================================================
              2. ORDERS MANAGEMENT
             ========================================================= */}
          {page === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-stone-900">Customer Orders</h1>
                  <p className="text-sm text-stone-500">
                    Track specs, quantities, and production stage progression
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={loadOrders}
                    className="flex items-center gap-2 border border-stone-300 bg-white hover:bg-stone-50 rounded-xl px-3.5 py-2.5 text-sm font-medium transition"
                  >
                    <RefreshCw size={15} /> Refresh
                  </button>
                  <button
                    onClick={() => setPage('new-order')}
                    className="flex items-center gap-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white px-4 py-2.5 text-sm font-medium transition shadow-sm"
                  >
                    <Plus size={16} /> New Order
                  </button>
                </div>
              </div>

              {/* SEARCH & STATUS PILLS */}
              <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3">
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-3 text-stone-400" />
                  <input
                    value={orderSearch}
                    onChange={e => setOrderSearch(e.target.value)}
                    placeholder="Search by order number (TMB-...), product name, or fabric colour…"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 pl-10 pr-4 py-2 text-sm focus:bg-white focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    onClick={() => setOrderStatusFilter('all')}
                    className={
                      'px-3 py-1.5 rounded-lg text-xs font-medium transition shrink-0 ' +
                      (orderStatusFilter === 'all'
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200')
                    }
                  >
                    All ({orders.length})
                  </button>
                  {statuses.map(st => {
                    const count = orders.filter(o => o.status === st).length;
                    return (
                      <button
                        key={st}
                        onClick={() => setOrderStatusFilter(st)}
                        className={
                          'px-3 py-1.5 rounded-lg text-xs font-medium transition shrink-0 ' +
                          (orderStatusFilter === st
                            ? 'bg-amber-700 text-white'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200')
                        }
                      >
                        {labelStage(st)} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center">
                  <ClipboardList className="mx-auto text-stone-300" size={36} />
                  <p className="font-semibold text-stone-800 mt-3">No matching orders</p>
                  <p className="text-sm text-stone-500 mt-1">
                    Adjust your filters or create a new customer garment order.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-mono uppercase tracking-wider text-stone-500">
                          <th className="py-3.5 px-5">Order Code</th>
                          <th className="py-3.5 px-4">Product & Fabric</th>
                          <th className="py-3.5 px-4">Due Date</th>
                          <th className="py-3.5 px-4 text-right">Volume</th>
                          <th className="py-3.5 px-4 text-right">Total (LKR)</th>
                          <th className="py-3.5 px-5 text-right">Workflow Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-sm">
                        {filteredOrders.map(order => (
                          <tr key={order.id} className="hover:bg-stone-50/90 transition">
                            <td className="py-4 px-5 font-mono text-xs font-semibold text-stone-900 whitespace-nowrap">
                              {order.order_number}
                            </td>
                            <td className="py-4 px-4">
                              <p className="font-semibold text-stone-900">
                                {order.product_name || 'Garment order'}
                              </p>
                              <p className="text-xs text-stone-500 mt-0.5">
                                {order.fabric_colour || 'No colour specified'}
                              </p>
                            </td>
                            <td className="py-4 px-4 text-xs font-mono text-stone-600 whitespace-nowrap">
                              {order.due_date || '—'}
                            </td>
                            <td className="py-4 px-4 text-right font-mono tabular-nums font-medium text-stone-800 whitespace-nowrap">
                              {order.quantity} pcs
                            </td>
                            <td className="py-4 px-4 text-right font-mono tabular-nums font-semibold text-stone-900 whitespace-nowrap">
                              {money(orderValue(order))}
                            </td>
                            <td className="py-4 px-5 text-right whitespace-nowrap">
                              <select
                                value={order.status}
                                onChange={e =>
                                  updateOrderStatus(
                                    order.id,
                                    e.target.value as OrderStatus
                                  )
                                }
                                className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer focus:outline-none ${orderBadgeClass(order.status)}`}
                              >
                                {statuses.map(s => (
                                  <option key={s} value={s} className="bg-white text-stone-900">
                                    {labelStage(s)}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              3. NEW ORDER FORM
             ========================================================= */}
          {page === 'new-order' && (
            <div className="max-w-3xl mx-auto">
              <button
                onClick={() => setPage('orders')}
                className="flex items-center gap-2 text-sm text-stone-600 hover:text-stone-900 mb-5 transition"
              >
                <ArrowLeft size={16} /> Back to orders
              </button>

              <div className="mb-6">
                <h1 className="text-2xl font-semibold text-stone-900">Create Garment Order</h1>
                <p className="text-sm text-stone-500 mt-1">
                  Configure customer details, fabric GSM, size run, and unit pricing
                </p>
              </div>

              <form
                onSubmit={createOrder}
                className="bg-white border border-stone-200 rounded-2xl p-6 md:p-8 space-y-6 shadow-2xs"
              >
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-wider text-amber-800 font-semibold mb-3">
                    01 · Customer Information
                  </h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    <label className="block text-sm font-medium text-stone-700 md:col-span-2">
                      Select Existing or New Customer
                      <select
                        value={customerId}
                        onChange={e => chooseCustomer(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">+ Create new customer profile</option>
                        {savedCustomers.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name}{c.phone ? ' (' + c.phone + ')' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-stone-700">
                      Customer / Brand Name *
                      <input
                        required
                        value={customerName}
                        readOnly={Boolean(customerId)}
                        onChange={e => setCustomerName(e.target.value)}
                        className={inputClass}
                        placeholder="e.g. Colombo Streetwear Co."
                      />
                    </label>
                    <label className="block text-sm font-medium text-stone-700">
                      Contact Number
                      <input
                        value={customerPhone}
                        readOnly={Boolean(customerId)}
                        onChange={e => setCustomerPhone(e.target.value)}
                        className={inputClass}
                        placeholder="+94 77 000 0000"
                      />
                    </label>
                  </div>
                </div>

                <div className="border-t border-stone-200 pt-6">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-amber-800 font-semibold mb-3">
                    02 · Garment Specification
                  </h3>
                  <label className="block text-sm font-medium text-stone-700">
                    Product Style / Silhouette *
                    <input
                      required
                      value={productName}
                      onChange={e => setProductName(e.target.value)}
                      className={inputClass}
                    />
                  </label>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-4">
                    <label className="text-sm font-medium text-stone-700">
                      Fabric Colour
                      <input
                        value={colour}
                        onChange={e => setColour(e.target.value)}
                        className={inputClass}
                        placeholder="Graphite Grey"
                      />
                    </label>
                    <label className="text-sm font-medium text-stone-700">
                      Fabric GSM
                      <input
                        type="number"
                        min="1"
                        value={gsm}
                        onChange={e => setGsm(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className="text-sm font-medium text-stone-700">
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
                    <label className="text-sm font-medium text-stone-700">
                      Target Due Date
                      <input
                        type="date"
                        value={dueDate}
                        onChange={e => setDueDate(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                  </div>
                </div>

                <div className="border-t border-stone-200 pt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-amber-800 font-semibold">
                      03 · Size Matrix Breakdown
                    </h3>
                    <span className="text-xs font-mono font-semibold bg-stone-100 px-2.5 py-1 rounded-lg">
                      Total: {totalQuantity} pcs
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {sizes.map((item, index) => (
                      <div key={index} className="rounded-xl border border-stone-200 bg-stone-50 p-2.5">
                        <input
                          value={item.size}
                          onChange={e =>
                            setSizes(old =>
                              old.map((s, i) =>
                                i === index
                                  ? { ...s, size: e.target.value }
                                  : s
                              )
                            )
                          }
                          className="w-full bg-transparent text-xs font-mono font-bold uppercase text-stone-700 focus:outline-none mb-1"
                          placeholder="SIZE"
                        />
                        <input
                          type="number"
                          min="0"
                          value={item.quantity}
                          onChange={e =>
                            setSizes(old =>
                              old.map((s, i) =>
                                i === index
                                  ? { ...s, quantity: e.target.value }
                                  : s
                              )
                            )
                          }
                          className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-mono tabular-nums"
                          placeholder="0"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSizes(old => [
                        ...old,
                        { size: '', quantity: '0' }
                      ])
                    }
                    className="text-xs font-semibold text-amber-800 hover:text-amber-900 mt-3 inline-flex items-center gap-1"
                  >
                    <Plus size={14} /> Add custom size
                  </button>
                </div>

                <div className="border-t border-stone-200 pt-6">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-amber-800 font-semibold mb-3">
                    04 · Commercial Pricing
                  </h3>
                  <div className="grid md:grid-cols-2 gap-4 items-center">
                    <label className="block text-sm font-medium text-stone-700">
                      Unit Price (LKR per piece)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={unitPrice}
                        onChange={e => setUnitPrice(e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <div className="rounded-2xl bg-stone-950 text-white p-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs text-stone-400">Estimated Order Total</p>
                        <p className="text-xl font-bold font-mono tabular-nums text-amber-400 mt-0.5">
                          {money(totalPrice)}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-stone-400">
                        {totalQuantity} × LKR {Number(unitPrice || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                <label className="block text-sm font-medium text-stone-700">
                  Production & Packing Notes
                  <textarea
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    className={inputClass}
                    rows={3}
                    placeholder="Stitching tolerances, neck label placement, or packaging specs…"
                  />
                </label>

                <button
                  disabled={busy}
                  className="w-full rounded-xl bg-stone-950 hover:bg-stone-800 text-white py-3.5 text-sm font-semibold transition disabled:opacity-50 shadow-sm"
                >
                  {busy ? 'Saving order…' : 'Confirm & Save Order'}
                </button>
              </form>
            </div>
          )}

          {/* =========================================================
              4. PRODUCTION FLOOR
             ========================================================= */}
          {page === 'production' && (
            <div className="space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-stone-900">Production Floor</h1>
                  <p className="text-sm text-stone-500">
                    Stage queues, operator assignments, and real-time piece completion
                  </p>
                </div>

                <div className="flex gap-2.5">
                  <button
                    onClick={openProduction}
                    className="flex items-center gap-2 border border-stone-300 bg-white hover:bg-stone-50 rounded-xl px-3.5 py-2.5 text-sm font-medium transition"
                  >
                    <RefreshCw size={15} /> Refresh
                  </button>
                  {isManager && (
                    <button
                      onClick={() => setPage('new-task')}
                      className="flex items-center gap-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white px-4 py-2.5 text-sm font-medium transition shadow-sm"
                    >
                      <Plus size={16} /> New Floor Task
                    </button>
                  )}
                </div>
              </div>

              {/* FLOOR SUMMARY BAR */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-stone-500">Total Tasks</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">{tasks.length}</p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-blue-700 font-medium">In Progress</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-blue-900 mt-1">
                    {tasks.filter(t => t.status === 'in_progress').length}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-red-700 font-medium">Blocked</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
                    {blockedTasksCount}
                  </p>
                </div>
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <p className="text-xs text-emerald-700 font-medium">Completed</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
                    {tasks.filter(t => t.status === 'done').length}
                  </p>
                </div>
              </div>

              {/* STAGE FILTER TABS */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => setStageFilter('all')}
                  className={
                    'px-3.5 py-2 rounded-xl text-xs font-medium transition shrink-0 ' +
                    (stageFilter === 'all'
                      ? 'bg-stone-900 text-white'
                      : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100')
                  }
                >
                  All Stages ({tasks.length})
                </button>
                <button
                  onClick={() => setStageFilter('blocked')}
                  className={
                    'px-3.5 py-2 rounded-xl text-xs font-medium transition shrink-0 ' +
                    (stageFilter === 'blocked'
                      ? 'bg-red-700 text-white'
                      : 'bg-white border border-stone-200 text-red-700 hover:bg-red-50')
                  }
                >
                  Blocked ({blockedTasksCount})
                </button>
                {stages.map(st => {
                  const count = tasks.filter(t => t.stage === st).length;
                  return (
                    <button
                      key={st}
                      onClick={() => setStageFilter(st)}
                      className={
                        'px-3.5 py-2 rounded-xl text-xs font-medium transition shrink-0 ' +
                        (stageFilter === st
                          ? 'bg-amber-700 text-white'
                          : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100')
                      }
                    >
                      {labelStage(st)} ({count})
                    </button>
                  );
                })}
              </div>

              {filteredTasks.length === 0 ? (
                <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center">
                  <Factory className="mx-auto text-stone-300" size={36} />
                  <p className="font-semibold text-stone-800 mt-3">
                    No production tasks in this view
                  </p>
                  <p className="text-sm text-stone-500 mt-1">
                    Select another stage tab or assign a new task from an active order.
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {filteredTasks.map(task => {
                    const order = getOrder(task);
                    const pct = task.planned_quantity > 0
                      ? Math.min(100, Math.round((task.completed_quantity / task.planned_quantity) * 100))
                      : 0;

                    return (
                      <div
                        key={task.id}
                        className={
                          'bg-white border rounded-2xl p-5 flex flex-col justify-between transition ' +
                          (task.status === 'blocked'
                            ? 'border-red-300 border-l-4 border-l-red-600 bg-red-50/20'
                            : task.status === 'done'
                              ? 'border-stone-200 opacity-85'
                              : 'border-stone-200 hover:border-amber-500')
                        }
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-stone-900 bg-stone-100 px-2 py-0.5 rounded">
                                  {order?.order_number || 'ORDER'}
                                </span>
                                <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                                  {labelStage(task.stage)}
                                </span>
                              </div>
                              <h3 className="font-semibold text-stone-900 mt-2">
                                {order?.product_name || 'Garment order'}
                              </h3>
                              <p className="text-xs text-stone-500 mt-0.5">
                                Operator: <strong className="text-stone-700">{getEmployeeName(task.assigned_to)}</strong>
                              </p>
                            </div>

                            <span className={
                              'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ' +
                              (task.status === 'done'
                                ? 'bg-emerald-100 text-emerald-800'
                                : task.status === 'in_progress'
                                  ? 'bg-blue-100 text-blue-800'
                                  : task.status === 'blocked'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-stone-100 text-stone-700')
                            }>
                              {labelStage(task.status)}
                            </span>
                          </div>

                          {/* VISUAL PROGRESS BAR */}
                          <div className="mt-4">
                            <div className="flex justify-between text-xs font-mono mb-1.5">
                              <span className="text-stone-600">
                                {task.completed_quantity} / {task.planned_quantity} pcs
                              </span>
                              <span className="font-semibold text-stone-900">{pct}%</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                              <div
                                className={
                                  'h-full rounded-full transition-all ' +
                                  (task.status === 'blocked'
                                    ? 'bg-red-600'
                                    : task.status === 'done'
                                      ? 'bg-emerald-600'
                                      : 'bg-amber-600')
                                }
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {task.notes && (
                            <p className="text-xs text-stone-600 bg-stone-50 rounded-lg p-2.5 mt-3 border border-stone-100">
                              {task.notes}
                            </p>
                          )}
                        </div>

                        {isManager && (
                          <div className="border-t border-stone-100 mt-4 pt-3.5 space-y-3">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => downloadTaskPdf(task)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 px-3 py-1.5 text-xs font-medium transition"
                              >
                                <FileText size={13} /> Task Sheet PDF
                              </button>

                              {task.status !== 'done' && (
                                <button
                                  type="button"
                                  onClick={() => toggleTaskBlocked(task)}
                                  className={
                                    task.status === 'blocked'
                                      ? 'rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium transition'
                                      : 'rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-3 py-1.5 text-xs font-medium transition'
                                  }
                                >
                                  {task.status === 'blocked'
                                    ? 'Resume Task'
                                    : 'Flag Blocked'}
                                </button>
                              )}
                            </div>

                            {task.status === 'blocked' ? (
                              <p className="text-xs text-red-700 font-medium">
                                Task is paused. Resume it before logging completed pieces.
                              </p>
                            ) : task.status !== 'done' ? (
                              <div className="flex items-center gap-2">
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
                                  className="w-28 rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-mono tabular-nums"
                                />
                                <button
                                  onClick={() => saveTaskProgress(task)}
                                  className="rounded-lg bg-stone-950 hover:bg-stone-800 text-white px-3.5 py-1.5 text-xs font-medium transition"
                                >
                                  Update Count
                                </button>
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              5. CREATE PRODUCTION TASK
             ========================================================= */}
          {page === 'new-task' && (
            <div className="max-w-2xl mx-auto">
              <button
                onClick={() => setPage('production')}
                className="flex items-center gap-2 text-sm text-stone-600 hover:text-stone-900 mb-5 transition"
              >
                <ArrowLeft size={16} /> Back to production floor
              </button>

              <h1 className="text-2xl font-semibold text-stone-900 mb-1">
                Assign Production Task
              </h1>
              <p className="text-sm text-stone-500 mb-5">
                Route an order batch into a floor stage and assign an operator
              </p>

              {!isManager ? (
                <div className="bg-white border rounded-2xl p-6">
                  You do not have permission to create production tasks.
                </div>
              ) : (
                <form
                  onSubmit={createTask}
                  className="bg-white border border-stone-200 rounded-2xl p-6 md:p-8 space-y-4 shadow-2xs"
                >
                  <label className="block text-sm font-medium text-stone-700">
                    Customer Order *
                    <select
                      required
                      value={taskOrder}
                      onChange={e => {
                        setTaskOrder(e.target.value);
                        const selected = orders.find(
                          o => o.id === e.target.value
                        );
                        if (selected) {
                          setTaskQuantity(String(selected.quantity));
                        }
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

                  <div className="grid md:grid-cols-2 gap-4">
                    <label className="block text-sm font-medium text-stone-700">
                      Production Stage *
                      <select
                        required
                        value={taskStage}
                        onChange={e =>
                          setTaskStage(e.target.value as ProductionStage)
                        }
                        className={inputClass}
                      >
                        {stages.map(stage => (
                          <option key={stage} value={stage}>
                            {labelStage(stage)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-sm font-medium text-stone-700">
                      Planned Quantity (Pieces) *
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
                  </div>

                  <label className="block text-sm font-medium text-stone-700">
                    Assign Floor Operator
                    <select
                      value={taskEmployee}
                      onChange={e => setTaskEmployee(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Unassigned — assign later</option>
                      {employees.map(employee => (
                        <option key={employee.id} value={employee.id}>
                          {employee.full_name} — {employee.job_position}
                        </option>
                      ))}
                    </select>
                    {employees.length === 0 && (
                      <p className="text-xs text-stone-500 mt-1.5">
                        No active employees yet. Add operators in Team Roster.
                      </p>
                    )}
                  </label>

                  <label className="block text-sm font-medium text-stone-700">
                    Stage Instructions
                    <textarea
                      value={taskNotes}
                      onChange={e => setTaskNotes(e.target.value)}
                      className={inputClass}
                      rows={3}
                      placeholder="Thread colour codes, stitch density, or placement notes…"
                    />
                  </label>

                  <button
                    disabled={busy || orders.length === 0}
                    className="w-full rounded-xl bg-stone-950 hover:bg-stone-800 text-white py-3.5 text-sm font-semibold transition disabled:opacity-50"
                  >
                    {busy ? 'Creating task…' : 'Dispatch Task to Floor'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* =========================================================
              6. TEAM MANAGEMENT
             ========================================================= */}
          {page === 'team' && (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-stone-900">Team Roster</h1>
                  <p className="text-sm text-stone-500">
                    Manage factory operators, specialized roles, and WhatsApp contacts
                  </p>
                </div>

                <button
                  onClick={loadEmployees}
                  className="flex items-center gap-2 border border-stone-300 bg-white hover:bg-stone-50 rounded-xl px-3.5 py-2.5 text-sm font-medium transition"
                >
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>

              {!isManager ? (
                <div className="bg-white border rounded-2xl p-6">
                  Only owners and managers can manage employees.
                </div>
              ) : (
                <div className="grid lg:grid-cols-3 gap-6 items-start">
                  {/* ADD / EDIT FORM */}
                  <form
                    onSubmit={saveEmployee}
                    className="bg-white border border-stone-200 rounded-2xl p-5 md:p-6 space-y-4 lg:sticky lg:top-6"
                  >
                    <h3 className="font-semibold text-base text-stone-900">
                      {editingEmployee ? 'Edit Team Member' : 'Add Team Member'}
                    </h3>

                    <label className="block text-sm font-medium text-stone-700">
                      Full Name *
                      <input
                        required
                        value={employeeName}
                        onChange={e => setEmployeeName(e.target.value)}
                        className={inputClass}
                        placeholder="Enter full name"
                      />
                    </label>

                    <label className="block text-sm font-medium text-stone-700">
                      Job Position / Line *
                      <input
                        required
                        value={employeePosition}
                        onChange={e => setEmployeePosition(e.target.value)}
                        className={inputClass}
                        placeholder="e.g. Cutting, Sewing, Embroidery"
                      />
                    </label>

                    <label className="block text-sm font-medium text-stone-700">
                      WhatsApp Phone
                      <input
                        type="tel"
                        value={employeePhone}
                        onChange={e => setEmployeePhone(e.target.value)}
                        className={inputClass}
                        placeholder="+94 7XXXXXXXX"
                      />
                    </label>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="flex-1 rounded-xl bg-stone-950 hover:bg-stone-800 text-white px-4 py-2.5 text-sm font-medium transition disabled:opacity-50"
                      >
                        {busy
                          ? 'Saving…'
                          : editingEmployee
                            ? 'Save Changes'
                            : 'Add Member'}
                      </button>

                      {editingEmployee && (
                        <button
                          type="button"
                          onClick={resetEmployeeForm}
                          className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  {/* DIRECTORY LIST */}
                  <div className="lg:col-span-2 space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-white border border-stone-200 rounded-2xl p-3.5">
                        <p className="text-xs text-stone-500">Total Staff</p>
                        <p className="text-2xl font-bold font-mono tabular-nums mt-1">{employees.length}</p>
                      </div>
                      <div className="bg-white border border-stone-200 rounded-2xl p-3.5">
                        <p className="text-xs text-emerald-700">Active</p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
                          {employees.filter(e => e.active).length}
                        </p>
                      </div>
                      <div className="bg-white border border-stone-200 rounded-2xl p-3.5">
                        <p className="text-xs text-stone-500">Inactive</p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-stone-600 mt-1">
                          {employees.filter(e => !e.active).length}
                        </p>
                      </div>
                    </div>

                    <div className="relative">
                      <Search size={16} className="absolute left-3.5 top-3 text-stone-400" />
                      <input
                        value={employeeSearch}
                        onChange={e => setEmployeeSearch(e.target.value)}
                        placeholder="Search by name, role, or phone number…"
                        className="w-full rounded-xl border border-stone-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-amber-600 focus:outline-none"
                      />
                    </div>

                    {filteredEmployees.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center">
                        <Users className="mx-auto text-stone-300" size={34} />
                        <p className="font-semibold text-stone-800 mt-3">No team members found</p>
                      </div>
                    ) : (
                      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100">
                        {filteredEmployees.map(employee => (
                          <div
                            key={employee.id}
                            className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-stone-50/80 transition"
                          >
                            <div>
                              <div className="flex items-center gap-2.5">
                                <h4 className="font-semibold text-stone-900">
                                  {employee.full_name}
                                </h4>
                                <span className={
                                  'rounded-full px-2.5 py-0.5 text-[11px] font-medium ' +
                                  (employee.active
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-stone-100 text-stone-600 border border-stone-200')
                                }>
                                  {employee.active ? 'Active' : 'Inactive'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-stone-500">
                                <span className="font-medium text-amber-800">{employee.job_position}</span>
                                <span>·</span>
                                <span className="flex items-center gap-1 font-mono">
                                  <Phone size={12} />
                                  {employee.phone || 'No phone'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditEmployee(employee)}
                                className="flex items-center gap-1.5 border border-stone-300 bg-white hover:bg-stone-50 rounded-lg px-3 py-1.5 text-xs font-medium"
                              >
                                <Edit size={13} /> Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => toggleEmployeeActive(employee)}
                                className={
                                  employee.active
                                    ? 'flex items-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg px-3 py-1.5 text-xs font-medium'
                                    : 'flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg px-3 py-1.5 text-xs font-medium'
                                }
                              >
                                {employee.active
                                  ? <><UserX size={13} /> Deactivate</>
                                  : <><UserCheck size={13} /> Activate</>}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              7. FINANCE & LKR LEDGER
             ========================================================= */}
          {page === 'finance' && (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-stone-900">Finance & LKR Ledger</h1>
                  <p className="text-sm text-stone-500">
                    Customer receivables, operating expenses, and PDF/CSV statements
                  </p>
                </div>

                <button
                  onClick={openFinance}
                  className="flex items-center gap-2 border border-stone-300 bg-white hover:bg-stone-50 rounded-xl px-3.5 py-2.5 text-sm font-medium transition"
                >
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>

              {!canUseFinance ? (
                <div className="bg-white border rounded-2xl p-6">
                  You do not have permission to access Finance.
                </div>
              ) : (
                <>
                  {/* TOP KPI STRIP */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-stone-500 flex items-center gap-1.5">
                        <Banknote size={14} /> Billable Orders
                      </p>
                      <p className="text-lg font-bold font-mono tabular-nums mt-2">
                        {money(totalOrderValue)}
                      </p>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                        <TrendingUp size={14} /> Received
                      </p>
                      <p className="text-lg font-bold font-mono tabular-nums text-emerald-800 mt-2">
                        {money(totalReceived)}
                      </p>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-amber-800 flex items-center gap-1.5">
                        <Clock size={14} /> Outstanding
                      </p>
                      <p className="text-lg font-bold font-mono tabular-nums text-amber-900 mt-2">
                        {money(totalOutstanding)}
                      </p>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-red-700 flex items-center gap-1.5">
                        <AlertCircle size={14} /> Expenses
                      </p>
                      <p className="text-lg font-bold font-mono tabular-nums text-red-800 mt-2">
                        {money(totalExpenses)}
                      </p>
                    </div>

                    <div className="bg-stone-950 text-white rounded-2xl p-4">
                      <p className="text-xs text-stone-400">Net Cash Position</p>
                      <p className={
                        'text-lg font-bold font-mono tabular-nums mt-2 ' +
                        (estimatedCashSurplus >= 0 ? 'text-emerald-400' : 'text-red-400')
                      }>
                        {money(estimatedCashSurplus)}
                      </p>
                    </div>
                  </div>

                  {/* SUB-NAVIGATION TABS */}
                  <div className="flex gap-2 border-b border-stone-200 pb-3">
                    {[
                      { id: 'overview' as const, label: 'Balances & Ledgers' },
                      { id: 'record' as const, label: '+ Record Payment / Expense' },
                      { id: 'reports' as const, label: 'Statements & Exports' }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setFinanceTab(tab.id)}
                        className={
                          'px-4 py-2 rounded-xl text-xs font-semibold transition ' +
                          (financeTab === tab.id
                            ? 'bg-stone-950 text-white'
                            : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100')
                        }
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* TAB 1: BALANCES & LEDGERS */}
                  {financeTab === 'overview' && (
                    <div className="space-y-6">
                      {/* ORDER BALANCES TABLE */}
                      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                        <div className="px-5 py-4 border-b border-stone-200">
                          <h3 className="font-semibold text-base">Customer Order Balances</h3>
                        </div>

                        {financeOrders.length === 0 ? (
                          <div className="p-8 text-center text-sm text-stone-500">
                            No customer orders found.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-mono uppercase tracking-wider text-stone-500">
                                  <th className="py-3 px-5">Order</th>
                                  <th className="py-3 px-4">Customer</th>
                                  <th className="py-3 px-4 text-right">Order Total</th>
                                  <th className="py-3 px-4 text-right">Paid</th>
                                  <th className="py-3 px-4 text-right">Balance</th>
                                  <th className="py-3 px-5 text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100 text-sm">
                                {financeOrders.map(order => {
                                  const total = orderValue(order);
                                  const paid = getPaidAmount(order.id);
                                  const balance = getBalance(order);

                                  return (
                                    <tr key={order.id} className="hover:bg-stone-50/80">
                                      <td className="py-3.5 px-5 font-mono text-xs font-semibold">
                                        {order.order_number}
                                      </td>
                                      <td className="py-3.5 px-4">
                                        <p className="font-medium text-stone-900">
                                          {getCustomerName(order.customer_id || null)}
                                        </p>
                                        <p className="text-xs text-stone-500">
                                          {order.product_name || 'Garment order'} · {order.quantity} pcs
                                        </p>
                                      </td>
                                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                                        {money(total)}
                                      </td>
                                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                                        {money(paid)}
                                      </td>
                                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-stone-900">
                                        {money(balance)}
                                      </td>
                                      <td className="py-3.5 px-5 text-right">
                                        <span className={
                                          'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ' +
                                          (balance <= 0
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : paid > 0
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-red-100 text-red-800')
                                        }>
                                          {balance <= 0 ? 'Paid' : paid > 0 ? 'Part Paid' : 'Unpaid'}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* SPLIT PAYMENT & EXPENSE HISTORY */}
                      <div className="grid lg:grid-cols-2 gap-6">
                        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                          <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                            <h3 className="font-semibold text-base">Recent Payments</h3>
                            <span className="text-xs font-mono text-stone-500">{payments.length} entries</span>
                          </div>
                          {payments.length === 0 ? (
                            <div className="p-8 text-center text-sm text-stone-500">
                              No payments recorded yet.
                            </div>
                          ) : (
                            <div className="divide-y divide-stone-100 max-h-96 overflow-y-auto">
                              {payments.map(payment => {
                                const order = financeOrders.find(o => o.id === payment.order_id);
                                return (
                                  <div key={payment.id} className="p-4 flex items-center justify-between gap-3">
                                    <div>
                                      <p className="text-sm font-semibold text-stone-900">
                                        {getCustomerName(payment.customer_id)}
                                      </p>
                                      <p className="text-xs text-stone-500 font-mono mt-0.5">
                                        {order?.order_number || 'Order'} · {payment.method} · {new Date(payment.received_at).toLocaleDateString('en-LK')}
                                      </p>
                                    </div>
                                    <p className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                                      + {money(Number(payment.amount_lkr))}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                          <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                            <h3 className="font-semibold text-base">Recent Expenses</h3>
                            <span className="text-xs font-mono text-stone-500">{expenses.length} entries</span>
                          </div>
                          {expenses.length === 0 ? (
                            <div className="p-8 text-center text-sm text-stone-500">
                              No expenses recorded yet.
                            </div>
                          ) : (
                            <div className="divide-y divide-stone-100 max-h-96 overflow-y-auto">
                              {expenses.map(expense => (
                                <div key={expense.id} className="p-4 flex items-center justify-between gap-3">
                                  <div>
                                    <p className="text-sm font-semibold text-stone-900">
                                      {expense.description}
                                    </p>
                                    <p className="text-xs text-stone-500 mt-0.5">
                                      <span className="text-amber-800 font-medium">{expense.category}</span> ·{' '}
                                      <span className="font-mono">
                                        {new Date(expense.expense_date + 'T00:00:00').toLocaleDateString('en-LK')}
                                      </span>
                                    </p>
                                  </div>
                                  <p className="font-mono tabular-nums text-sm font-semibold text-red-700">
                                    - {money(Number(expense.amount_lkr))}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: RECORD PAYMENT & EXPENSE FORMS */}
                  {financeTab === 'record' && (
                    <div className="grid lg:grid-cols-2 gap-6">
                      <form
                        onSubmit={recordPayment}
                        className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4"
                      >
                        <h3 className="font-semibold text-base text-stone-900">
                          Record Customer Payment
                        </h3>

                        <label className="block text-sm font-medium text-stone-700">
                          Customer Order *
                          <select
                            required
                            value={paymentOrder}
                            onChange={e => {
                              setPaymentOrder(e.target.value);
                              setPaymentAmount('');
                            }}
                            className={inputClass}
                          >
                            <option value="">Choose an outstanding order</option>
                            {financeOrders
                              .filter(order => getBalance(order) > 0)
                              .map(order => (
                                <option key={order.id} value={order.id}>
                                  {order.order_number} — {getCustomerName(order.customer_id || null)} ({money(getBalance(order))})
                                </option>
                              ))}
                          </select>
                        </label>

                        {paymentOrder && (
                          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center justify-between text-xs">
                            <span className="text-amber-900 font-medium">Remaining Balance:</span>
                            <span className="font-mono font-bold text-amber-950 text-sm">
                              {money(getBalance(financeOrders.find(o => o.id === paymentOrder)!))}
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-sm font-medium text-stone-700">
                            Amount (LKR) *
                            <input
                              required
                              type="number"
                              min="0.01"
                              step="0.01"
                              max={paymentOrder
                                ? getBalance(financeOrders.find(o => o.id === paymentOrder)!)
                                : undefined}
                              value={paymentAmount}
                              onChange={e => setPaymentAmount(e.target.value)}
                              className={inputClass}
                              placeholder="0.00"
                            />
                          </label>

                          <label className="block text-sm font-medium text-stone-700">
                            Method *
                            <select
                              value={paymentMethod}
                              onChange={e => setPaymentMethod(e.target.value)}
                              className={inputClass}
                            >
                              <option>Bank transfer</option>
                              <option>Cash</option>
                              <option>Card</option>
                              <option>Cheque</option>
                              <option>Other</option>
                            </select>
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-sm font-medium text-stone-700">
                            Date Received *
                            <input
                              required
                              type="date"
                              value={paymentDate}
                              onChange={e => setPaymentDate(e.target.value)}
                              className={inputClass}
                            />
                          </label>

                          <label className="block text-sm font-medium text-stone-700">
                            Reference #
                            <input
                              value={paymentReference}
                              onChange={e => setPaymentReference(e.target.value)}
                              className={inputClass}
                              placeholder="Slip / receipt ID"
                            />
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={busy || !paymentOrder || financeOrders.length === 0}
                          className="w-full rounded-xl bg-stone-950 hover:bg-stone-800 text-white py-3 text-sm font-semibold transition disabled:opacity-50"
                        >
                          {busy ? 'Saving payment…' : 'Record Payment'}
                        </button>
                      </form>

                      <form
                        onSubmit={recordExpense}
                        className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4"
                      >
                        <h3 className="font-semibold text-base text-stone-900">
                          Record Operating Expense
                        </h3>

                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-sm font-medium text-stone-700">
                            Category *
                            <select
                              required
                              value={expenseCategory}
                              onChange={e => setExpenseCategory(e.target.value)}
                              className={inputClass}
                            >
                              {expenseCategories.map(category => (
                                <option key={category} value={category}>
                                  {category}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="block text-sm font-medium text-stone-700">
                            Amount (LKR) *
                            <input
                              required
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={expenseAmount}
                              onChange={e => setExpenseAmount(e.target.value)}
                              className={inputClass}
                              placeholder="0.00"
                            />
                          </label>
                        </div>

                        <label className="block text-sm font-medium text-stone-700">
                          Description *
                          <input
                            required
                            value={expenseDescription}
                            onChange={e => setExpenseDescription(e.target.value)}
                            className={inputClass}
                            placeholder="e.g. 240 GSM Combed Cotton Jersey roll"
                          />
                        </label>

                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-sm font-medium text-stone-700">
                            Expense Date *
                            <input
                              required
                              type="date"
                              value={expenseDate}
                              onChange={e => setExpenseDate(e.target.value)}
                              className={inputClass}
                            />
                          </label>

                          <label className="block text-sm font-medium text-stone-700">
                            Invoice / Bill #
                            <input
                              value={expenseReference}
                              onChange={e => setExpenseReference(e.target.value)}
                              className={inputClass}
                              placeholder="Optional reference"
                            />
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full rounded-xl bg-stone-950 hover:bg-stone-800 text-white py-3 text-sm font-semibold transition disabled:opacity-50"
                        >
                          {busy ? 'Saving expense…' : 'Record Expense'}
                        </button>
                      </form>
                    </div>
                  )}

                  {/* TAB 3: REPORTS & EXPORTS */}
                  {financeTab === 'reports' && (
                    <div className="space-y-6">
                      {/* MONTHLY SUMMARY */}
                      <div className="bg-white border border-stone-200 rounded-2xl p-6">
                        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                          <div>
                            <h3 className="font-semibold text-base">Monthly Cash Snapshot</h3>
                            <p className="text-xs text-stone-500">
                              Cash received minus recorded expenses for the selected month
                            </p>
                          </div>
                          <input
                            type="month"
                            value={financeMonth}
                            onChange={e => setFinanceMonth(e.target.value)}
                            className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
                          />
                        </div>

                        <div className="grid sm:grid-cols-3 gap-3.5">
                          <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 p-4">
                            <p className="text-xs text-emerald-800">Monthly Inflows</p>
                            <p className="text-lg font-bold font-mono tabular-nums text-emerald-950 mt-1">
                              {money(monthlyPayments)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-red-50/80 border border-red-200 p-4">
                            <p className="text-xs text-red-800">Monthly Outflows</p>
                            <p className="text-lg font-bold font-mono tabular-nums text-red-950 mt-1">
                              {money(monthlyExpenses)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-4">
                            <p className="text-xs text-amber-900">Net Monthly Cash</p>
                            <p className={
                              'text-lg font-bold font-mono tabular-nums mt-1 ' +
                              (monthlyCashMovement >= 0 ? 'text-emerald-800' : 'text-red-800')
                            }>
                              {money(monthlyCashMovement)}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* DATE RANGE & DOWNLOADS */}
                      <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-5">
                        <div>
                          <h3 className="font-semibold text-base">Custom Date Range & Exports</h3>
                          <p className="text-xs text-stone-500">
                            Generate printable PDF statements or raw CSV spreadsheets
                          </p>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-4">
                          <label className="block text-sm font-medium text-stone-700">
                            Start Date
                            <input
                              type="date"
                              value={financeStartDate}
                              onChange={e => setFinanceStartDate(e.target.value)}
                              className={inputClass}
                            />
                          </label>
                          <label className="block text-sm font-medium text-stone-700">
                            End Date
                            <input
                              type="date"
                              value={financeEndDate}
                              onChange={e => setFinanceEndDate(e.target.value)}
                              className={inputClass}
                            />
                          </label>
                        </div>

                        {!validFinanceDateRange ? (
                          <p className="text-sm text-red-700">
                            Start date must be on or before the end date.
                          </p>
                        ) : (
                          <>
                            <div className="grid sm:grid-cols-2 gap-3.5">
                              <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                                <p className="text-xs text-stone-500">Period Payments ({filteredPayments.length})</p>
                                <p className="text-lg font-bold font-mono tabular-nums text-emerald-800 mt-1">
                                  {money(filteredPaymentTotal)}
                                </p>
                              </div>
                              <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                                <p className="text-xs text-stone-500">Period Expenses ({filteredExpenses.length})</p>
                                <p className="text-lg font-bold font-mono tabular-nums text-red-800 mt-1">
                                  {money(filteredExpenseTotal)}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={downloadFinancialPdf}
                                className="inline-flex items-center gap-2 rounded-xl bg-amber-700 hover:bg-amber-600 text-white px-4 py-2.5 text-sm font-medium transition"
                              >
                                <FileText size={15} /> Print / Save Financial PDF
                              </button>
                              <button
                                type="button"
                                onClick={downloadPaymentReport}
                                disabled={filteredPayments.length === 0}
                                className="inline-flex items-center gap-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white px-4 py-2.5 text-sm font-medium transition disabled:opacity-40"
                              >
                                <Download size={15} /> Payments CSV
                              </button>
                              <button
                                type="button"
                                onClick={downloadExpenseReport}
                                disabled={filteredExpenses.length === 0}
                                className="inline-flex items-center gap-2 rounded-xl bg-stone-950 hover:bg-stone-800 text-white px-4 py-2.5 text-sm font-medium transition disabled:opacity-40"
                              >
                                <Download size={15} /> Expenses CSV
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {/* EXPENSE CATEGORY BREAKDOWN */}
                      {validFinanceDateRange && expenseCategoryTotals.length > 0 && (
                        <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
                          <h3 className="font-semibold text-base">Expense Category Breakdown</h3>
                          {expenseCategoryTotals.map(item => {
                            const percentage = filteredExpenseTotal > 0
                              ? (item.total / filteredExpenseTotal) * 100
                              : 0;
                            return (
                              <div key={item.category}>
                                <div className="flex justify-between text-xs mb-1.5">
                                  <span className="font-medium text-stone-800">{item.category}</span>
                                  <span className="font-mono tabular-nums text-stone-600">
                                    {money(item.total)} ({percentage.toFixed(1)}%)
                                  </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-amber-700"
                                    style={{ width: `${percentage}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* =========================================================
              8. INVENTORY PLACEHOLDER VIEW
             ========================================================= */}
          {page === 'inventory' && (
            <div className="bg-white border border-stone-200 rounded-3xl p-10 md:p-14 text-center max-w-xl mx-auto mt-8">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800 mb-4">
                <Package size={26} />
              </div>
              <span className="text-[11px] font-mono uppercase tracking-wider bg-stone-100 text-stone-600 px-3 py-1 rounded-full">
                Phase 3 Module
              </span>
              <h2 className="text-xl font-semibold text-stone-900 mt-3">
                Fabric & Trim Inventory
              </h2>
              <p className="text-sm text-stone-500 mt-2">
                Roll-by-roll GSM tracking, ribbing, embroidery threads, woven neck labels, and automatic BOM deduction are scheduled for the next release.
              </p>
              <button
                onClick={() => setPage('dashboard')}
                className="mt-6 rounded-xl bg-stone-950 text-white px-5 py-2.5 text-sm font-medium"
              >
                Return to Command Center
              </button>
            </div>
          )}

        </div>
      </main>

      {/* FLOATING STATUS TOAST */}
      {showStatusToast && status && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-stone-950 text-stone-100 border border-stone-800 rounded-2xl px-4 py-3 shadow-xl flex items-center gap-3 text-xs">
          <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
          <span className="flex-1 leading-relaxed">{status}</span>
          <button
            onClick={() => setShowStatusToast(false)}
            className="text-stone-400 hover:text-white p-1"
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
