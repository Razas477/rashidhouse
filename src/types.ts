export interface ProductImage {
  id: number;
  image_url: string;
  is_primary: number;
  sort_order: number;
}

export interface Product {
  id: number;
  docId?: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  name: string;
  slug: string;
  brand: string;
  sku: string;
  price: number;
  old_price: number | null;
  discount_percent: number;
  stock: number;
  gender: 'Men' | 'Women' | 'Unisex';
  sub_collection: string;
  fragrance_family: string;
  watch_style: string;
  bag_type: string;
  color: string;
  scent_notes: string;
  short_description: string;
  description: string;
  featured: number;
  is_best_seller: number;
  is_new_arrival: number;
  rating_avg: number;
  review_count: number;
  is_sample: number;
  primary_image: string;
  video_url?: string;
  images: ProductImage[];
}

export interface Category {
  id: number;
  docId?: string;
  name: string;
  slug: string;
  description: string;
  banner_image: string;
  display_order: number;
}

export interface CartItem {
  id: number;
  docId?: string;
  product_id: number;
  productDocId?: string;
  quantity: number;
  name: string;
  slug: string;
  price: number;
  old_price: number | null;
  stock: number;
  category_name: string;
  image_url: string;
}

export interface CartState {
  items: CartItem[];
  subtotal: number;
  shipping_fee: number;
  total: number;
  count: number;
}

export interface Review {
  id: number;
  docId?: string;
  product_id: number;
  productDocId?: string;
  product_name?: string;
  reviewer_name: string;
  reviewer_city: string;
  rating: number;
  comment: string;
  is_approved?: number;
  created_at: string;
}

export interface OrderItem {
  id: number;
  docId?: string;
  product_id: number;
  productDocId?: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: number;
  docId?: string;
  order_number: string;
  full_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  province: string;
  payment_method: string;
  payment_status: string;
  order_status: string;
  subtotal: number;
  shipping_fee: number;
  total_amount: number;
  notes: string;
  created_at: string;
  items?: OrderItem[];
  tcs_tracking_number?: string | null;
  tcs_booking_status?: string | null;
  tcs_booked_at?: string | null;
  tcs_destination_city?: string | null;
  tcs_courier?: string | null;
  tcs_booking_message?: string | null;
  tcs_last_error?: string | null;
}

export interface UserProfile {
  id: number;
  uid?: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  created_at?: string;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'perfumes' }
  | { page: 'watches' }
  | { page: 'bags' }
  | { page: 'decor' }
  | { page: 'product'; slug: string }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'track' }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'login' }
  | { page: 'register' }
  | { page: 'account' }
  | { page: 'wishlist' }
  | { page: 'admin' }
  | { page: 'sitemap' };
