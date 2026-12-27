'use client';

import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase';
import {
  Factory, ShieldCheck, Package, Users, Wallet,
  ClipboardList, LogOut, RefreshCw, Plus, ArrowLeft,
  Search, Edit, UserCheck, UserX, Phone, Banknote,
  TrendingUp, AlertCircle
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

const tiles = [
  { name: 'Orders', detail: 'Customer orders and order status', icon: ClipboardList },
  { name: 'Production floor', detail: 'Work queues, stages and quality checks', icon: Factory },
  { name: 'Inventory', detail: 'Fabric, trims and stock movements', icon: Package },
  { name: 'Team', detail: 'Employee records and job positions', icon: Users },
  { name: 'Finance', detail: 'Payments, costs and balances in LKR', icon: Wallet },
];

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';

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

export default function Home() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState('Checking session…');
  const [busy, setBusy] = useState(false);
  const [supabase, setSupabase] =
    useState<ReturnType<typeof createClient> | null>(null);

  const [page, setPage] = useState<
    'dashboard' | 'orders' | 'new-order' |
    'production' | 'new-task' | 'team' | 'finance'
  >('dashboard');

  const [orders, setOrders] = useState<Order[]>([]);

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
      setStatus('Setup required: check Supabase configuration.');
    }
  }, []);

  async function loadProfile() {
    if (!supabase) return;

    const {
      data: { user }
    } = await supabase.auth.getUser();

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

    if (error) {
      setStatus(error.message);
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
    setStatus('You have signed out.');
  }

  // ORDERS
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

  async function loadSavedCustomers() {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('customers')
      .select('id,name,phone')
      .order('name');
    if (error) {
      setStatus('Could not load customers: ' + error.message);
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
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) throw new Error('Please sign in again.');

      // Reuse a saved customer; create one only for a new name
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
        // A retry after a failed order reuses this customer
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
            total_lkr: totalPrice,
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
      setStatus('Status update failed: ' + error.message);
    } else {
      setStatus('Order status updated.');
      await loadOrders();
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
      setStatus('Could not load employees: ' + error.message);
      return;
    }

    setEmployees((data || []) as Employee[]);
  }

  async function openTeam() {
    if (!isManager) {
      setStatus('Only owners and managers can manage the team.');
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
      setStatus('Please enter the employee name.');
      return;
    }

    if (!employeePosition.trim()) {
      setStatus('Please enter a job position.');
      return;
    }

    setBusy(true);
    setStatus(editingEmployee ? 'Updating employee…' : 'Adding employee…');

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
      setStatus('EMPLOYEE ERROR: ' + error.message);
    } else {
      setStatus(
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
    setStatus('Editing ' + employee.full_name);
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
      setStatus('Employee status update failed: ' + error.message);
    } else {
      setStatus(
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

    setStatus('Loading production tasks…');

    const { data: taskData, error: taskError } =
      await supabase
        .from('production_tasks')
        .select('*')
        .order('created_at', { ascending: false });

    if (taskError) {
      setStatus('Could not load production tasks: ' + taskError.message);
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

  const filteredEmployees = employees.filter(employee =>
    employee.full_name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
    employee.job_position.toLowerCase().includes(employeeSearch.toLowerCase()) ||
    (employee.phone || '').includes(employeeSearch)
  );

  // FINANCE
  async function loadFinance() {
    if (!supabase || !profile || !canUseFinance) return;

    setStatus('Loading Finance…');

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
      setStatus('Could not load Finance orders: ' + orderResult.error.message);
      return;
    }

    if (customerResult.error) {
      setStatus('Could not load customers: ' + customerResult.error.message);
      return;
    }

    if (paymentResult.error) {
      setStatus('Could not load payments: ' + paymentResult.error.message);
      return;
    }

    if (expenseResult.error) {
      setStatus('Could not load expenses: ' + expenseResult.error.message);
      return;
    }

    setFinanceOrders((orderResult.data || []) as Order[]);
    setCustomers((customerResult.data || []) as Customer[]);
    setPayments((paymentResult.data || []) as Payment[]);
    setExpenses((expenseResult.data || []) as Expense[]);

    setStatus('Finance data loaded.');
  }

  async function openFinance() {
    if (!canUseFinance) {
      setStatus('You do not have permission to access Finance.');
      return;
    }

    setPage('finance');
    await loadFinance();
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

  // Quotes and cancelled orders are not money owed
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

  // EXPENSE CATEGORY BREAKDOWN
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

  // DOWNLOAD PAYMENT REPORT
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

  // DOWNLOAD EXPENSE REPORT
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
      setStatus('Please select a valid report date range.');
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
      setStatus('The PDF window was blocked. Allow pop-ups and try again.');
      return;
    }

    reportWindow.document.open();
    reportWindow.document.write(reportHtml);
    reportWindow.document.close();

    reportWindow.onload = () => {
      reportWindow.focus();
      reportWindow.print();
    };

    setStatus('Financial report opened. Choose Save as PDF.');
  }


  // PRODUCTION TASK PDF
  async function downloadTaskPdf(task: ProductionTask) {
    // Open first: phones block windows opened after a wait
    const win = window.open('', '_blank');
    if (!win || !supabase) {
      win?.close();
      setStatus('The PDF window was blocked. Allow pop-ups and try again.');
      return;
    }

    const order = getOrder(task);
    const { data: sizeData, error } = await supabase
      .from('order_items')
      .select('size_label,quantity')
      .eq('order_id', task.order_id);

    const esc = (v: unknown) =>
      String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

    const sizes = error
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
      ['Sizes (whole order)', sizes],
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
      setStatus('Please select an order.');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setStatus('Enter a valid payment amount.');
      return;
    }

    const balance = getBalance(selectedOrder);

    if (amount > balance) {
      setStatus(
        'Payment cannot exceed the outstanding balance of ' +
        money(balance)
      );
      return;
    }

    if (!paymentDate) {
      setStatus('Please select the payment date.');
      return;
    }

    setBusy(true);
    setStatus('Saving customer payment…');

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
      setStatus('Payment recorded successfully.');

      await loadFinance();
    } catch (error: unknown) {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : String(error);

      setStatus('PAYMENT ERROR: ' + message);
    }

    setBusy(false);
  }

  // RECORD EXPENSE
  async function recordExpense(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !profile || !canUseFinance) return;

    const amount = Number(expenseAmount);

    if (!expenseDescription.trim()) {
      setStatus('Please enter an expense description.');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setStatus('Enter a valid expense amount.');
      return;
    }

    if (!expenseDate) {
      setStatus('Please select the expense date.');
      return;
    }

    setBusy(true);
    setStatus('Saving expense…');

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

      setStatus('Expense recorded successfully.');

      await loadFinance();
    } catch (error: unknown) {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : String(error);

      setStatus('EXPENSE ERROR: ' + message);
    }

    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-stone-50">

      {/* HEADER */}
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
              Use your TAMBRA owner or manager account.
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
            {/* WORKSPACE HEADING */}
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

            {/* DASHBOARD */}
            {page === 'dashboard' && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {tiles.map(t => (
                  <button
                    key={t.name}
                    onClick={() => {
                      if (t.name === 'Orders') setPage('orders');
                      if (t.name === 'Production floor') openProduction();
                      if (t.name === 'Team') openTeam();
                      if (t.name === 'Finance') openFinance();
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
                          : t.name === 'Team'
                            ? 'Open team management →'
                            : t.name === 'Finance'
                              ? 'Open Finance →'
                              : 'Coming in a future phase'}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {/* FINANCE */}
            {page === 'finance' && (
              <div>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                  <button
                    onClick={() => setPage('dashboard')}
                    className="flex items-center gap-2 text-sm text-stone-600"
                  >
                    <ArrowLeft size={17} /> Dashboard
                  </button>

                  <button
                    onClick={loadFinance}
                    className="flex items-center gap-2 border border-stone-300 bg-white rounded-lg px-3 py-2 text-sm"
                  >
                    <RefreshCw size={15} /> Refresh
                  </button>
                </div>

                <h2 className="text-2xl font-semibold">Finance</h2>
                <p className="text-sm text-stone-500 mt-1 mb-5">
                  Customer payments, expenses and outstanding order balances.
                </p>

                {!canUseFinance ? (
                  <div className="bg-white border rounded-xl p-6">
                    You do not have permission to access Finance.
                  </div>
                ) : (
                  <>
                    {/* FINANCE SUMMARY */}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">

                      <div className="bg-white border border-stone-200 rounded-xl p-4">
                        <div className="flex items-center gap-2 text-stone-500 text-sm">
                          <Banknote size={17} /> Order value
                        </div>
                        <p className="text-xl font-semibold mt-2">
                          {money(totalOrderValue)}
                        </p>
                      </div>

                      <div className="bg-white border border-stone-200 rounded-xl p-4">
                        <div className="flex items-center gap-2 text-green-700 text-sm">
                          <TrendingUp size={17} /> Payments received
                        </div>
                        <p className="text-xl font-semibold text-green-800 mt-2">
                          {money(totalReceived)}
                        </p>
                      </div>

                      <div className="bg-white border border-stone-200 rounded-xl p-4">
                        <div className="flex items-center gap-2 text-red-700 text-sm">
                          <AlertCircle size={17} /> Outstanding
                        </div>
                        <p className="text-xl font-semibold text-red-800 mt-2">
                          {money(totalOutstanding)}
                        </p>
                      </div>

                      <div className="bg-white border border-stone-200 rounded-xl p-4">
                        <div className="flex items-center gap-2 text-red-700 text-sm">
                          <Banknote size={17} /> Total expenses
                        </div>
                        <p className="text-xl font-semibold text-red-800 mt-2">
                          {money(totalExpenses)}
                        </p>
                      </div>

                      <div className="bg-white border border-stone-200 rounded-xl p-4">
                        <div className="flex items-center gap-2 text-stone-500 text-sm">
                          <TrendingUp size={17} /> Estimated cash surplus / deficit
                        </div>
                        <p className={
                          'text-xl font-semibold mt-2 ' +
                          (estimatedCashSurplus >= 0
                            ? 'text-green-800'
                            : 'text-red-800')
                        }>
                          {money(estimatedCashSurplus)}
                        </p>
                      </div>
                    </div>

                    {/* MONTHLY FINANCE REPORT */}
                    <div className="bg-white border border-stone-200 rounded-2xl p-5 md:p-6 mb-6">
                      <h3 className="font-semibold text-lg">
                        Monthly financial summary
                      </h3>

                      <p className="text-sm text-stone-500 mt-1 mb-4">
                        Monthly customer payments, expenses and estimated cash movement.
                      </p>

                      <label className="block text-sm">
                        Select month
                        <input
                          type="month"
                          value={financeMonth}
                          onChange={e => setFinanceMonth(e.target.value)}
                          className={inputClass}
                        />
                      </label>

                      <div className="grid sm:grid-cols-3 gap-3 mt-4">
                        <div className="rounded-xl bg-green-50 p-4">
                          <p className="text-sm text-green-800">
                            Monthly payments
                          </p>
                          <p className="text-lg font-semibold text-green-900 mt-2">
                            {money(monthlyPayments)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-red-50 p-4">
                          <p className="text-sm text-red-800">
                            Monthly expenses
                          </p>
                          <p className="text-lg font-semibold text-red-900 mt-2">
                            {money(monthlyExpenses)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-amber-50 p-4">
                          <p className="text-sm text-amber-900">
                            Estimated cash surplus / deficit
                          </p>
                          <p className={
                            'text-lg font-semibold mt-2 ' +
                            (monthlyCashMovement >= 0
                              ? 'text-green-800'
                              : 'text-red-800')
                          }>
                            {money(monthlyCashMovement)}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-stone-500 mt-3">
                        This is cash received minus recorded expenses, not accounting profit.
                      </p>
                    </div>

                    {/* DATE RANGE REPORTS */}
                    <div className="bg-white border border-stone-200 rounded-2xl p-5 md:p-6 mb-6">
                      <h3 className="font-semibold text-lg">
                        Financial reports
                      </h3>

                      <p className="text-sm text-stone-500 mt-1 mb-4">
                        Choose a date range to review and download payment and expense records.
                      </p>

                      <div className="grid sm:grid-cols-2 gap-4">
                        <label className="block text-sm">
                          Start date
                          <input
                            type="date"
                            value={financeStartDate}
                            onChange={e => setFinanceStartDate(e.target.value)}
                            className={inputClass}
                          />
                        </label>

                        <label className="block text-sm">
                          End date
                          <input
                            type="date"
                            value={financeEndDate}
                            onChange={e => setFinanceEndDate(e.target.value)}
                            className={inputClass}
                          />
                        </label>
                      </div>

                      {!validFinanceDateRange ? (
                        <p className="text-sm text-red-700 mt-4">
                          Please select a valid date range. The start date must not be after the end date.
                        </p>
                      ) : (
                        <>
                          <div className="grid sm:grid-cols-2 gap-3 mt-4">
                            <div className="rounded-xl bg-green-50 p-4">
                              <p className="text-sm text-green-800">
                                Payments in selected period
                              </p>
                              <p className="text-lg font-semibold text-green-900 mt-1">
                                {money(filteredPaymentTotal)}
                              </p>
                              <p className="text-xs text-green-800 mt-1">
                                {filteredPayments.length} payment records
                              </p>
                            </div>

                            <div className="rounded-xl bg-red-50 p-4">
                              <p className="text-sm text-red-800">
                                Expenses in selected period
                              </p>
                              <p className="text-lg font-semibold text-red-900 mt-1">
                                {money(filteredExpenseTotal)}
                              </p>
                              <p className="text-xs text-red-800 mt-1">
                                {filteredExpenses.length} expense records
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-3 mt-4">
                            <button
                              type="button"
                              onClick={downloadPaymentReport}
                              disabled={filteredPayments.length === 0}
                              className="rounded-lg bg-stone-950 text-white px-4 py-3 text-sm disabled:opacity-40"
                            >
                              Download payment CSV
                            </button>

                            <button
                              type="button"
                              onClick={downloadExpenseReport}
                              disabled={filteredExpenses.length === 0}
                              className="rounded-lg bg-stone-950 text-white px-4 py-3 text-sm disabled:opacity-40"
                            >
                              Download expense CSV
                            </button>

                            <button
                              type="button"
                              onClick={downloadFinancialPdf}
                              className="rounded-lg bg-stone-950 text-white px-4 py-3 text-sm"
                            >
                              Download financial PDF
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {/* EXPENSE CATEGORY BREAKDOWN */}
                    <div className="bg-white border border-stone-200 rounded-2xl p-5 md:p-6 mb-6">
                      <h3 className="font-semibold text-lg">
                        Expense category breakdown
                      </h3>

                      <p className="text-sm text-stone-500 mt-1 mb-4">
                        Category totals for the selected report date range.
                      </p>

                      {!validFinanceDateRange ? (
                        <p className="text-sm text-red-700">
                          Select a valid date range to view this breakdown.
                        </p>
                      ) : expenseCategoryTotals.length === 0 ? (
                        <p className="text-sm text-stone-500">
                          No expenses found in this date range.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {expenseCategoryTotals.map(item => {
                            const percentage = filteredExpenseTotal > 0
                              ? (item.total / filteredExpenseTotal) * 100
                              : 0;

                            return (
                              <div key={item.category}>
                                <div className="flex justify-between gap-3 text-sm mb-1">
                                  <span className="font-medium">
                                    {item.category}
                                  </span>
                                  <span>{money(item.total)}</span>
                                </div>

                                <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-amber-700"
                                    style={{ width: `${percentage}%` }}
                                  />
                                </div>

                                <p className="text-xs text-stone-500 mt-1">
                                  {percentage.toFixed(1)}% of selected-period expenses
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* RECORD PAYMENT */}
                    <form
                      onSubmit={recordPayment}
                      className="bg-white border border-stone-200 rounded-2xl p-5 md:p-6 mb-6"
                    >
                      <h3 className="font-semibold text-lg mb-4">
                        Record customer payment
                      </h3>

                      <div className="grid md:grid-cols-2 gap-4">
                        <label className="block text-sm md:col-span-2">
                          Select customer order *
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
                                  {order.order_number} — {getCustomerName(order.customer_id || null)} — Balance: {money(getBalance(order))}
                                </option>
                              ))}
                          </select>
                        </label>

                        {paymentOrder && (
                          <div className="md:col-span-2 rounded-lg bg-amber-50 p-3 text-sm">
                            <p className="text-stone-600">
                              Outstanding balance
                            </p>
                            <p className="font-semibold text-amber-900 text-lg">
                              {money(
                                getBalance(
                                  financeOrders.find(o => o.id === paymentOrder)!
                                )
                              )}
                            </p>
                          </div>
                        )}

                        <label className="block text-sm">
                          Payment amount (LKR) *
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
                            placeholder="Enter amount"
                          />
                        </label>

                        <label className="block text-sm">
                          Payment method *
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

                        <label className="block text-sm">
                          Payment date *
                          <input
                            required
                            type="date"
                            value={paymentDate}
                            onChange={e => setPaymentDate(e.target.value)}
                            className={inputClass}
                          />
                        </label>

                        <label className="block text-sm">
                          Reference / receipt number
                          <input
                            value={paymentReference}
                            onChange={e => setPaymentReference(e.target.value)}
                            className={inputClass}
                            placeholder="Optional reference"
                          />
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={busy || !paymentOrder || financeOrders.length === 0}
                        className="mt-5 rounded-lg bg-stone-950 text-white px-5 py-3 text-sm font-medium disabled:opacity-50"
                      >
                        {busy ? 'Saving payment…' : 'Save payment'}
                      </button>
                    </form>

                    {/* RECORD EXPENSE */}
                    <form
                      onSubmit={recordExpense}
                      className="bg-white border border-stone-200 rounded-2xl p-5 md:p-6 mb-6"
                    >
                      <h3 className="font-semibold text-lg mb-4">
                        Record business expense
                      </h3>

                      <div className="grid md:grid-cols-2 gap-4">
                        <label className="block text-sm">
                          Expense category *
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

                        <label className="block text-sm">
                          Amount (LKR) *
                          <input
                            required
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={expenseAmount}
                            onChange={e => setExpenseAmount(e.target.value)}
                            className={inputClass}
                            placeholder="Enter expense amount"
                          />
                        </label>

                        <label className="block text-sm md:col-span-2">
                          Description *
                          <input
                            required
                            value={expenseDescription}
                            onChange={e => setExpenseDescription(e.target.value)}
                            className={inputClass}
                            placeholder="What was this expense for?"
                          />
                        </label>

                        <label className="block text-sm">
                          Expense date *
                          <input
                            required
                            type="date"
                            value={expenseDate}
                            onChange={e => setExpenseDate(e.target.value)}
                            className={inputClass}
                          />
                        </label>

                        <label className="block text-sm">
                          Reference / receipt number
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
                        className="mt-5 rounded-lg bg-stone-950 text-white px-5 py-3 text-sm font-medium disabled:opacity-50"
                      >
                        {busy ? 'Saving expense…' : 'Save expense'}
                      </button>
                    </form>

                    {/* ORDER BALANCES */}
                    <div className="mb-6">
                      <h3 className="font-semibold text-lg mb-3">
                        Customer order balances
                      </h3>

                      {financeOrders.length === 0 ? (
                        <div className="bg-white border rounded-xl p-6 text-center text-stone-500">
                          No customer orders found.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {financeOrders.map(order => {
                            const total = orderValue(order);
                            const paid = getPaidAmount(order.id);
                            const balance = getBalance(order);

                            return (
                              <div
                                key={order.id}
                                className="bg-white border border-stone-200 rounded-xl p-4"
                              >
                                <div className="flex flex-wrap justify-between gap-3">
                                  <div>
                                    <p className="font-semibold">
                                      {order.order_number}
                                    </p>
                                    <p className="text-sm text-stone-600">
                                      {getCustomerName(order.customer_id || null)}
                                    </p>
                                    <p className="text-xs text-stone-500 mt-1">
                                      {order.product_name || 'Garment order'} · {order.quantity} pieces
                                    </p>
                                  </div>

                                  <div className="text-right">
                                    <span className={
                                      'inline-block rounded-full px-3 py-1 text-xs ' +
                                      (balance <= 0
                                        ? 'bg-green-100 text-green-800'
                                        : paid > 0
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-red-100 text-red-800')
                                    }>
                                      {balance <= 0
                                        ? 'Paid'
                                        : paid > 0
                                          ? 'Part paid'
                                          : 'Unpaid'}
                                    </span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-3 gap-2 mt-4 text-sm">
                                  <div>
                                    <p className="text-xs text-stone-500">
                                      Order total
                                    </p>
                                    <p className="font-medium">{money(total)}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-stone-500">Paid</p>
                                    <p className="font-medium text-green-700">
                                      {money(paid)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs text-stone-500">
                                      Balance
                                    </p>
                                    <p className="font-semibold text-red-700">
                                      {money(balance)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* PAYMENT HISTORY */}
                    <div className="mb-6">
                      <h3 className="font-semibold text-lg mb-3">
                        Payment history
                      </h3>

                      {payments.length === 0 ? (
                        <div className="bg-white border border-stone-200 rounded-xl p-8 text-center">
                          <Wallet className="mx-auto text-stone-400" size={30} />
                          <p className="font-semibold mt-3">
                            No payments recorded
                          </p>
                          <p className="text-sm text-stone-500 mt-1">
                            Payments will appear here after you record them.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {payments.map(payment => {
                            const order = financeOrders.find(
                              o => o.id === payment.order_id
                            );

                            return (
                              <div
                                key={payment.id}
                                className="bg-white border border-stone-200 rounded-xl p-4"
                              >
                                <div className="flex flex-wrap justify-between gap-3">
                                  <div>
                                    <p className="font-semibold">
                                      {order?.order_number || 'Order unavailable'}
                                    </p>
                                    <p className="text-sm text-stone-600">
                                      {getCustomerName(payment.customer_id)}
                                    </p>
                                    <p className="text-xs text-stone-500 mt-1">
                                      {payment.method} · {new Date(payment.received_at).toLocaleDateString('en-LK')}
                                    </p>
                                    {payment.reference && (
                                      <p className="text-xs text-stone-500 mt-1">
                                        Reference: {payment.reference}
                                      </p>
                                    )}
                                  </div>

                                  <p className="font-semibold text-green-700">
                                    + {money(Number(payment.amount_lkr))}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* EXPENSE HISTORY */}
                    <div>
                      <h3 className="font-semibold text-lg mb-3">
                        Expense history
                      </h3>

                      {expenses.length === 0 ? (
                        <div className="bg-white border border-stone-200 rounded-xl p-8 text-center">
                          <Banknote className="mx-auto text-stone-400" size={30} />
                          <p className="font-semibold mt-3">
                            No expenses recorded
                          </p>
                          <p className="text-sm text-stone-500 mt-1">
                            Expenses will appear here after you record them.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {expenses.map(expense => (
                            <div
                              key={expense.id}
                              className="bg-white border border-stone-200 rounded-xl p-4"
                            >
                              <div className="flex flex-wrap justify-between gap-3">
                                <div>
                                  <p className="font-semibold">
                                    {expense.description}
                                  </p>
                                  <p className="text-sm text-amber-800 mt-1">
                                    {expense.category}
                                  </p>
                                  <p className="text-xs text-stone-500 mt-1">
                                    {new Date(
                                      expense.expense_date + 'T00:00:00'
                                    ).toLocaleDateString('en-LK')}
                                  </p>
                                  {expense.reference && (
                                    <p className="text-xs text-stone-500 mt-1">
                                      Reference: {expense.reference}
                                    </p>
                                  )}
                                </div>

                                <p className="font-semibold text-red-700">
                                  - {money(Number(expense.amount_lkr))}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TEAM MANAGEMENT */}
            {page === 'team' && (
              <div>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                  <button
                    onClick={() => {
                      resetEmployeeForm();
                      setPage('dashboard');
                    }}
                    className="flex items-center gap-2 text-sm text-stone-600"
                  >
                    <ArrowLeft size={17} /> Dashboard
                  </button>

                  <button
                    onClick={loadEmployees}
                    className="flex items-center gap-2 border border-stone-300 bg-white rounded-lg px-3 py-2 text-sm"
                  >
                    <RefreshCw size={15} /> Refresh
                  </button>
                </div>

                <h2 className="text-2xl font-semibold">Team Management</h2>
                <p className="text-sm text-stone-500 mt-1 mb-5">
                  Manage TAMBRA employees, job positions and contact details.
                </p>

                {!isManager ? (
                  <div className="bg-white border rounded-xl p-6">
                    Only owners and managers can manage employees.
                  </div>
                ) : (
                  <>
                    <form
                      onSubmit={saveEmployee}
                      className="bg-white border border-stone-200 rounded-2xl p-5 md:p-6 mb-6"
                    >
                      <h3 className="font-semibold text-lg mb-4">
                        {editingEmployee ? 'Edit employee' : 'Add new employee'}
                      </h3>

                      <div className="grid md:grid-cols-2 gap-4">
                        <label className="block text-sm">
                          Employee full name *
                          <input
                            required
                            value={employeeName}
                            onChange={e => setEmployeeName(e.target.value)}
                            className={inputClass}
                            placeholder="Enter employee name"
                          />
                        </label>

                        <label className="block text-sm">
                          WhatsApp phone number
                          <input
                            type="tel"
                            value={employeePhone}
                            onChange={e => setEmployeePhone(e.target.value)}
                            className={inputClass}
                            placeholder="+94 7XXXXXXXX"
                          />
                        </label>

                        <label className="block text-sm md:col-span-2">
                          Job position *
                          <input
                            required
                            value={employeePosition}
                            onChange={e => setEmployeePosition(e.target.value)}
                            className={inputClass}
                            placeholder="e.g. Cutting, Sewing, Finishing"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-2 mt-5">
                        <button
                          type="submit"
                          disabled={busy}
                          className="rounded-lg bg-stone-950 text-white px-5 py-2.5 text-sm font-medium disabled:opacity-50"
                        >
                          {busy
                            ? 'Please wait…'
                            : editingEmployee
                              ? 'Save changes'
                              : 'Add employee'}
                        </button>

                        {editingEmployee && (
                          <button
                            type="button"
                            onClick={resetEmployeeForm}
                            className="rounded-lg border border-stone-300 px-5 py-2.5 text-sm"
                          >
                            Cancel edit
                          </button>
                        )}
                      </div>
                    </form>

                    <div className="grid grid-cols-3 gap-3 mb-5">
                      <div className="bg-white border border-stone-200 rounded-xl p-3">
                        <p className="text-xs text-stone-500">Total team</p>
                        <p className="text-2xl font-semibold">{employees.length}</p>
                      </div>
                      <div className="bg-white border border-stone-200 rounded-xl p-3">
                        <p className="text-xs text-stone-500">Active</p>
                        <p className="text-2xl font-semibold text-green-700">
                          {employees.filter(e => e.active).length}
                        </p>
                      </div>
                      <div className="bg-white border border-stone-200 rounded-xl p-3">
                        <p className="text-xs text-stone-500">Inactive</p>
                        <p className="text-2xl font-semibold text-red-700">
                          {employees.filter(e => !e.active).length}
                        </p>
                      </div>
                    </div>

                    <div className="relative mb-4">
                      <Search size={17} className="absolute left-3 top-3 text-stone-400" />
                      <input
                        value={employeeSearch}
                        onChange={e => setEmployeeSearch(e.target.value)}
                        placeholder="Search name, position or phone number"
                        className="w-full rounded-lg border border-stone-300 pl-10 pr-3 py-2.5 text-sm"
                      />
                    </div>

                    <h3 className="font-semibold mb-3">Employee directory</h3>

                    {filteredEmployees.length === 0 ? (
                      <div className="bg-white rounded-xl border border-stone-200 p-8 text-center">
                        <Users className="mx-auto text-stone-400" size={32} />
                        <p className="font-semibold mt-3">No employees found</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredEmployees.map(employee => (
                          <div
                            key={employee.id}
                            className="bg-white border border-stone-200 rounded-xl p-4"
                          >
                            <div className="flex flex-wrap justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <h4 className="font-semibold">
                                    {employee.full_name}
                                  </h4>
                                  <span className={
                                    'rounded-full px-2 py-1 text-xs ' +
                                    (employee.active
                                      ? 'bg-green-100 text-green-800'
                                      : 'bg-red-100 text-red-800')
                                  }>
                                    {employee.active ? 'Active' : 'Inactive'}
                                  </span>
                                </div>
                                <p className="text-sm text-amber-800 mt-1">
                                  {employee.job_position}
                                </p>
                                <p className="text-xs text-stone-500 mt-2 flex items-center gap-1">
                                  <Phone size={13} />
                                  {employee.phone || 'No phone number added'}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => startEditEmployee(employee)}
                                  className="flex items-center gap-1 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                                >
                                  <Edit size={14} /> Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() => toggleEmployeeActive(employee)}
                                  className={
                                    employee.active
                                      ? 'flex items-center gap-1 bg-red-700 text-white rounded-lg px-3 py-2 text-sm'
                                      : 'flex items-center gap-1 bg-green-700 text-white rounded-lg px-3 py-2 text-sm'
                                  }
                                >
                                  {employee.active
                                    ? <><UserX size={14} /> Deactivate</>
                                    : <><UserCheck size={14} /> Activate</>}
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ORDERS */}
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
                              {money(orderValue(order))}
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

            {/* NEW ORDER */}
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
                    <label className="block text-sm mb-3">
                      Saved customer
                      <select
                        value={customerId}
                        onChange={e => chooseCustomer(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">+ New customer</option>
                        {savedCustomers.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name}{c.phone ? ' (' + c.phone + ')' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm">
                      Customer name *
                      <input
                        required
                        value={customerName}
                        readOnly={Boolean(customerId)}
                        onChange={e => setCustomerName(e.target.value)}
                        className={inputClass}
                        placeholder="Customer or company name"
                      />
                    </label>
                    <label className="block text-sm mt-3">
                      Phone number
                      <input
                        value={customerPhone}
                        readOnly={Boolean(customerId)}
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
                              setSizes(old =>
                                old.map((s, i) =>
                                  i === index
                                    ? { ...s, size: e.target.value }
                                    : s
                                )
                              )
                            }
                            className={inputClass}
                            placeholder="Size"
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
                            className={inputClass}
                            placeholder="Quantity"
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
                        {money(totalPrice)}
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

                <h2 className="text-2xl font-semibold mb-2">
                  Production floor
                </h2>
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
                    <p className="font-semibold mt-3">
                      No production tasks yet
                    </p>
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

                          {isManager && (
                            <div className="border-t border-stone-200 mt-4 pt-3">
                              <button
                                type="button"
                                onClick={() => downloadTaskPdf(task)}
                                className="rounded-lg bg-stone-950 text-white px-4 py-2 text-sm font-medium mr-2"
                              >
                                Task PDF
                              </button>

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
                  <div className="bg-white border rounded-xl p-6">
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

                    <label className="block text-sm">
                      Production stage *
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
                            {employee.full_name} — {employee.job_position}
                          </option>
                        ))}
                      </select>
                      {employees.length === 0 && (
                        <p className="text-xs text-stone-500 mt-2">
                          No active employees yet. Add employees in Team Management.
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

            {/* ROLE */}
            <div className="mt-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-950">
              <strong>Role:</strong> {profile.role}
              {isManager
                ? ' · Team and production management access'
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
