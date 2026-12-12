INSERT OR IGNORE INTO company_tenants (id, company_name, plan_code, license_status, notes)
VALUES ('comp_public_demo', 'OMNI ASSETS Demo', 'DEMO', 'ACTIVE', 'Dữ liệu mẫu cho bản trải nghiệm công khai');

INSERT OR IGNORE INTO users (id, name, email, password, role, department, status, company_id) VALUES
  ('public_demo_admin', 'Quản trị viên demo', 'admin@omni-demo.example', '', 'ADMIN', 'Ban Giám Đốc', 'ACTIVE', 'comp_public_demo'),
  ('public_demo_manager', 'Quản lý demo', 'manager@omni-demo.example', '', 'MANAGER', 'Kế toán', 'ACTIVE', 'comp_public_demo'),
  ('public_demo_staff', 'Nhân viên demo', 'staff@omni-demo.example', '', 'STAFF', 'Kỹ thuật', 'ACTIVE', 'comp_public_demo');

INSERT OR IGNORE INTO assets (id, code, name, category, purchase_date, price, status, location, assigned_to_user_id, company_id) VALUES
  ('public_demo_asset_laptop', 'DEMO-TS-01', 'Laptop kỹ thuật', 'Máy tính xách tay', date('now', '-75 days'), 18500000, 'IN_USE', 'Văn phòng mẫu', 'public_demo_staff', 'comp_public_demo'),
  ('public_demo_asset_monitor', 'DEMO-TS-02', 'Màn hình phòng họp', 'Màn hình hiển thị', date('now', '-35 days'), 4500000, 'MAINTENANCE', 'Phòng họp mẫu', NULL, 'comp_public_demo');

INSERT OR IGNORE INTO tasks (id, title, assigned_to_user_id, due_date, priority, status, company_id) VALUES
  ('public_demo_task_stock', 'Kiểm kê thiết bị văn phòng', 'public_demo_staff', date('now', '+2 days'), 'HIGH', 'IN_PROGRESS', 'comp_public_demo'),
  ('public_demo_task_review', 'Đối chiếu chứng từ tháng', 'public_demo_manager', date('now', '+5 days'), 'MEDIUM', 'PENDING', 'comp_public_demo');

INSERT OR IGNORE INTO finance (id, type, category, amount, date, description, company_id) VALUES
  ('public_demo_revenue', 'REVENUE', 'Dịch vụ', 28500000, date('now', 'start of month'), 'Doanh thu minh họa', 'comp_public_demo'),
  ('public_demo_expense', 'EXPENSE', 'Vận hành', 7900000, date('now', 'start of month'), 'Chi phí minh họa', 'comp_public_demo');

INSERT OR IGNORE INTO contracts (id, code, title, type, partner_name, value, start_date, end_date, status, company_id) VALUES
  ('public_demo_contract', 'DEMO-HD-01', 'Hợp đồng bảo trì thiết bị', 'SERVICE', 'Đối tác mẫu', 24000000,
    date('now', '-60 days'), date('now', '+25 days'), 'ACTIVE', 'comp_public_demo');

INSERT OR IGNORE INTO attendance (id, user_id, date, check_in, check_out, total_hours, status, company_id) VALUES
  ('public_demo_attendance', 'public_demo_staff', date('now', '-1 day'), '08:25', '17:30', 7.6, 'ON_TIME', 'comp_public_demo');
