-- Cloudflare D1 Schema for Enterprise Management System

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'STAFF', -- ADMIN, MANAGER, STAFF
  department TEXT NOT NULL DEFAULT '',
  phone TEXT,
  avatar TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- Máy tính, Thiết bị mạng, Bàn ghế, Xe cộ, v.v.
  serial_number TEXT,
  purchase_date DATE,
  price REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'IN_USE', -- IN_USE, AVAILABLE, MAINTENANCE, BROKEN, LIQUIDATED
  location TEXT,
  assigned_to_user_id TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (assigned_to_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS finance (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL, -- REVENUE (Thu), EXPENSE (Chi)
  category TEXT NOT NULL,
  amount REAL NOT NULL,
  date DATE NOT NULL,
  description TEXT,
  invoice_number TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  assigned_to_user_id TEXT,
  due_date DATETIME NOT NULL,
  priority TEXT NOT NULL DEFAULT 'MEDIUM', -- LOW, MEDIUM, HIGH, URGENT
  status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING, IN_PROGRESS, COMPLETED, OVERDUE
  urgency TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (assigned_to_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL, -- PARTNER, SERVICE, ASSET_LEASE, EMPLOYEE
  partner_name TEXT NOT NULL,
  value REAL DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- DRAFT, ACTIVE, EXPIRED, TERMINATED
  notes TEXT,
  terms TEXT,
  appendices TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS handover_protocols (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  asset_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'HANDOVER', -- HANDOVER (Bàn giao), RETURN (Thu hồi), AUDIT (Kiểm kê)
  handover_date DATE NOT NULL,
  condition TEXT NOT NULL DEFAULT 'Hoạt động tốt',
  status TEXT NOT NULL DEFAULT 'COMPLETED',
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (asset_id) REFERENCES assets(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  code TEXT,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_contract_templates (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  category_name TEXT,
  summary TEXT,
  structure_schema TEXT,
  sample_content TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS company_tenants (
  id TEXT PRIMARY KEY,
  company_name TEXT NOT NULL,
  tax_id TEXT,
  admin_name TEXT,
  admin_email TEXT,
  admin_phone TEXT,
  plan_code TEXT NOT NULL DEFAULT 'TRIAL_2M',
  license_status TEXT NOT NULL DEFAULT 'ACTIVE',
  start_date DATE,
  expire_date DATE,
  revenue REAL NOT NULL DEFAULT 0,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS license_keys (
  id TEXT PRIMARY KEY,
  license_key TEXT UNIQUE NOT NULL,
  plan_code TEXT NOT NULL,
  plan_name TEXT,
  company_id TEXT,
  company_name TEXT,
  duration_months INTEGER NOT NULL DEFAULT 12,
  price REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  notes TEXT,
  activated_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS license_orders (
  id TEXT PRIMARY KEY,
  company_id TEXT,
  company_name TEXT NOT NULL,
  plan_code TEXT NOT NULL,
  plan_name TEXT,
  duration_months INTEGER,
  amount REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'PENDING',
  order_date DATE NOT NULL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  date DATE NOT NULL,
  check_in TIME,
  check_out TIME,
  total_hours REAL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ON_TIME', -- ON_TIME, LATE, EARLY_LEAVE, ABSENT, LEAVE_PERMITTED
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
