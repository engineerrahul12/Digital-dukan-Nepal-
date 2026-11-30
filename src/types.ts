export type UserRole = 'seller' | 'customer' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'active' | 'suspended';
  preferred_lang: 'en' | 'ne';
  seller_id?: number;
  shop_id?: number;
  shop_slug?: string;
}

export interface Seller {
  id: number;
  user_id: number;
  province: string;
  district: string;
  municipality: string;
  business_category: string;
  verification_status: 'pending' | 'verified' | 'suspended';
  subscription_plan: 'free' | 'starter' | 'pro' | 'business';
  subscription_status: 'active' | 'expiring' | 'expired';
  subscription_expires_at: string;
}

export interface Category {
  id: number;
  slug: string;
  name_en: string;
  name_ne: string;
  icon_name: string;
  sort_order: number;
}

export interface Shop {
  id: number;
  seller_id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  logo_url: string;
  cover_url: string;
  phone: string;
  email: string;
  address: string;
  province: string;
  district: string;
  municipality: string;
  opening_hours: string;
  facebook_url: string;
  instagram_url: string;
  tiktok_url: string;
  whatsapp_number: string;
  theme: 'minimal' | 'artisan' | 'modern' | 'bold';
  primary_color: string;
  accent_color: string;
  layout_style: 'grid' | 'editorial';
  approval_status: 'approved' | 'pending' | 'rejected' | 'suspended';
  is_featured: number;
  delivery_fee_npr: number;
  free_delivery_threshold_npr: number;
  business_category?: string;
  verification_status?: 'pending' | 'verified' | 'suspended';
  subscription_plan?: string;
  avg_rating?: number;
  review_count?: number;
  product_count?: number;
  created_at: string;
}

export interface Product {
  id: number;
  shop_id: number;
  category_slug: string;
  name: string;
  description: string;
  price_npr: number;
  discount_percent: number;
  final_price_npr: number;
  images: string[];
  sku: string;
  stock_qty: number;
  min_order_qty: number;
  status: 'active' | 'inactive';
  is_featured: number;
  sales_count: number;
  shop_name?: string;
  shop_slug?: string;
}

export interface CartItem {
  productId: number;
  shopId: number;
  shopName: string;
  shopSlug: string;
  name: string;
  image: string;
  priceNpr: number;
  finalPriceNpr: number;
  quantity: number;
  stockQty: number;
  minOrderQty: number;
  deliveryFeeNpr: number;
  freeDeliveryThresholdNpr: number;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  product_image: string;
  unit_price_npr: number;
  quantity: number;
  line_total_npr: number;
}

export interface Order {
  id: number;
  order_code: string;
  shop_id: number;
  shop_name?: string;
  shop_slug?: string;
  shop_phone?: string;
  shop_address?: string;
  customer_user_id: number | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  delivery_address: string;
  landmark: string;
  order_notes: string;
  payment_method: 'cod' | 'esewa' | 'khalti' | 'bank_transfer';
  payment_status: 'pending' | 'awaiting_verification' | 'paid' | 'failed';
  payment_reference: string;
  subtotal_npr: number;
  delivery_fee_npr: number;
  discount_npr: number;
  total_npr: number;
  status: OrderStatus;
  delivery_partner: string;
  tracking_note: string;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
}

export interface Review {
  id: number;
  shop_id: number;
  product_id: number | null;
  order_code: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  status: 'published' | 'removed';
  shop_name?: string;
  created_at: string;
}

export interface Message {
  id: number;
  shop_id: number;
  customer_user_id: number | null;
  customer_name: string;
  customer_phone: string;
  sender_role: 'customer' | 'seller';
  order_code: string;
  product_id: number | null;
  body: string;
  is_read: number;
  shop_name?: string;
  shop_slug?: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  type: string;
  title: string;
  body: string;
  link: string;
  is_read: number;
  created_at: string;
}

export interface SavedAddress {
  id: number;
  user_id: number;
  label: string;
  recipient_name: string;
  phone: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  full_address: string;
  landmark: string;
  is_default: number;
}
