export type DateFormatOption = "DD-MM-YYYY" | "MM-DD-YYYY" | "YYYY-MM-DD";
export type ThemeOption = "light" | "dark" | "system";
export type BillStatus = "unpaid" | "paid";
export type BillRecurrence = "none" | "monthly" | "quarterly" | "yearly";
export type ReminderRecurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";
export type ReminderCategory = "bill_payment" | "important_date" | "personal";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  currency_code: string;
  currency_symbol: string;
  date_format: DateFormatOption;
  theme: ThemeOption;
  opening_balance: number;
  in_app_notifications: boolean;
  browser_notifications: boolean;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  is_default: boolean;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentRecord {
  id: string;
  user_id: string;
  folder_id: string | null;
  name: string;
  original_name: string;
  file_type: string;
  mime_type: string;
  file_size: number;
  storage_path: string;
  description: string;
  tags: string[];
  is_favourite: boolean;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  expense_date: string;
  category: string;
  payment_method: string;
  description: string;
  receipt_path: string | null;
  receipt_name: string | null;
  receipt_mime_type: string | null;
  bill_payment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Income {
  id: string;
  user_id: string;
  source: string;
  amount: number;
  income_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface Bill {
  id: string;
  user_id: string;
  name: string;
  category: string;
  amount: number;
  due_date: string;
  description: string;
  status: BillStatus;
  is_recurring: boolean;
  recurrence_interval: BillRecurrence;
  receipt_path: string | null;
  receipt_name: string | null;
  receipt_mime_type: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillPayment {
  id: string;
  user_id: string;
  bill_id: string;
  expense_id: string | null;
  amount: number;
  paid_date: string;
  payment_method: string;
  notes: string;
  receipt_path: string | null;
  receipt_name: string | null;
  created_at: string;
  updated_at: string;
  bill?: { name: string; category: string } | null;
}

export interface Note {
  id: string;
  user_id: string;
  title: string;
  content: string;
  category: string;
  is_pinned: boolean;
  is_favourite: boolean;
  created_at: string;
  updated_at: string;
}

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  description: string;
  remind_date: string;
  remind_time: string;
  category: ReminderCategory;
  is_completed: boolean;
  completed_at: string | null;
  recurrence_interval: ReminderRecurrence;
  created_at: string;
  updated_at: string;
}
