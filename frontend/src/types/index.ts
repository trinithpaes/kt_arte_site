export interface User {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface StoreSettings {
  store_name: string;
  cnpj: string;
  tagline: string;
  whatsapp_number: string;
  instagram_handle: string;
  email: string;
  address: string;
  about_text: string;
  updated_at: string;
}

export interface RawMaterial {
  id: string;
  name: string;
  unit: string;
  minimum_stock: string;
  average_cost: string | null;
  current_stock: string;
  is_low_stock: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  raw_material_id: string;
  raw_material_name: string | null;
  raw_material_unit: string | null;
  movement_type: string;
  quantity: string;
  unit_cost: string | null;
  supplier_id: string | null;
  supplier_name: string | null;
  production_order_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface ProductMaterial {
  id: string;
  raw_material_id: string;
  raw_material_name: string;
  unit: string;
  quantity: string;
  unit_cost: string | null;
  line_cost: string;
  missing_cost: boolean;
}

export interface ProductVariationGroup {
  name: string;
  options: string[];
}

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string | null;
  price: string;
  extra_cost?: string;
  materials_cost?: string;
  unit_cost?: string;
  profit_amount?: string;
  profit_margin_percent?: string | null;
  has_incomplete_cost?: boolean;
  missing_cost_materials?: string[];
  recipe_items?: ProductMaterial[];
  image_url: string | null;
  gallery_images?: string[];
  variations?: ProductVariationGroup[];
  variation_note?: string | null;
  is_customizable: boolean;
  production_days: number;
  min_order_quantity?: number;
  is_published: boolean;
  is_active: boolean;
  has_sales: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  document: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  document: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  product_id: string | null;
  description: string;
  quantity: string;
  unit_price: string;
  subtotal: string;
}

export interface Quote {
  id: string;
  quote_number: number;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  status: string;
  discount: string;
  total_amount: string;
  valid_until: string | null;
  notes: string | null;
  items: DocumentItem[];
  created_at: string;
  updated_at: string;
}

export interface SalePayment {
  id: string;
  amount: string;
  payment_method: string;
  notes: string | null;
  created_at: string;
}

export interface Sale {
  id: string;
  sale_number: number;
  customer_id: string | null;
  customer_name: string;
  quote_id: string | null;
  channel: string;
  payment_method: string;
  status: string;
  discount: string;
  total_amount: string;
  amount_paid: string;
  balance_due: string;
  notes: string | null;
  items: DocumentItem[];
  payments: SalePayment[];
  created_at: string;
  updated_at: string;
}

export interface ConsumedMaterial {
  movement_id: string;
  raw_material_id: string;
  raw_material_name: string;
  unit: string;
  quantity: string;
  notes: string | null;
  created_at: string;
}

export interface ProductionOrder {
  id: string;
  order_number: number;
  tracking_code: string;
  sale_id: string | null;
  customer_id: string | null;
  customer_name: string;
  title: string;
  description: string | null;
  status: string;
  due_date: string | null;
  recipe_applied_at: string | null;
  notes: string | null;
  consumed_materials: ConsumedMaterial[];
  created_at: string;
  updated_at: string;
}

export interface PublicOrderTracking {
  tracking_code: string;
  order_number: number;
  customer_name: string;
  title: string;
  status: string;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  store_name: string;
  store_whatsapp: string;
}

export interface RecipePreviewItem {
  raw_material_id: string;
  raw_material_name: string;
  unit: string;
  required_quantity: string;
  current_stock: string;
  has_enough_stock: boolean;
  missing_quantity: string;
}

export interface RecipePreview {
  order_id: string;
  already_applied: boolean;
  recipe_applied_at: string | null;
  source_description: string;
  items: RecipePreviewItem[];
  can_apply_all: boolean;
}

export interface CashMovement {
  id: string;
  cash_register_id: string;
  movement_type: string;
  category: string;
  amount: string;
  payment_method: string;
  description: string;
  sale_id: string | null;
  created_at: string;
}

export interface CashRegister {
  id: string;
  opened_at: string;
  closed_at: string | null;
  opening_balance: string;
  total_inflows: string;
  total_outflows: string;
  current_balance: string;
  expected_closing_balance: string | null;
  counted_closing_balance: string | null;
  difference: string | null;
  status: string;
  notes: string | null;
  closing_notes: string | null;
  movements: CashMovement[];
}

export interface DashboardData {
  revenue_today: number;
  revenue_month: number;
  sales_month_count: number;
  pending_sales_total: number;
  open_quotes_count: number;
  active_production_count: number;
  published_products_count: number;
  customers_count: number;
  low_stock_count: number;
  low_stock_materials: {
    id: string;
    name: string;
    unit: string;
    current_stock: number;
    minimum_stock: number;
  }[];
  cash_register: {
    id: string;
    status: string;
    opened_at: string;
    current_balance: number;
    total_inflows: number;
    total_outflows: number;
  } | null;
  recent_sales: {
    id: string;
    sale_number: number;
    customer_name: string;
    channel: string;
    payment_method: string;
    status: string;
    total_amount: number;
    created_at: string;
  }[];
}

export interface ReportsOverview {
  total_revenue: number;
  sales_count: number;
  average_ticket: number;
  estimated_recipe_cost: number;
  production_consumed_cost: number;
  effective_cost: number;
  estimated_profit: number;
  profit_margin_percent: number | null;
  by_channel: { channel: string; count: number; total: number }[];
  by_payment_method: { payment_method: string; count: number; total: number }[];
  top_products: {
    description: string;
    quantity: number;
    total_revenue: number;
    estimated_cost: number;
    estimated_profit: number;
  }[];
  top_customers: { customer_name: string; orders_count: number; total_spent: number }[];
  daily_revenue: { date: string; count: number; total: number }[];
}
