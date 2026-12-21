export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
export type PaymentMethod = 'efectivo' | 'transferencia' | 'otro'
export type StaffRole = 'owner' | 'barber'

export interface BusinessSettings {
  id?: number
  tagline: string | null
  about: string | null
  whatsapp: string | null
  address: string | null
  schedule_text: string | null
  instagram: string | null
  facebook: string | null
  tiktok: string | null
}

export interface Service {
  id: string
  name: string
  description: string | null
  price: number
  sunday_price: number | null
  duration_min: number
  active: boolean
  sort: number
}

export interface CustomerSummary {
  full_name: string
  phone: string
  email: string | null
}

export interface Customer {
  id: string
  full_name: string
  phone: string
  email: string | null
  created_at: string
  appointments: {
    id: string
    starts_at: string
    status: AppointmentStatus
    services: { name: string } | null
  }[]
}

export interface Appointment {
  id: string
  customer_id: string
  service_id: string
  starts_at: string
  ends_at: string
  price: number
  status: AppointmentStatus
  notes: string | null
  manage_token?: string
  created_at?: string
  customers?: CustomerSummary | null
  services?: { name: string; duration_min: number } | null
}

export interface ClientAppointmentView {
  id: string
  starts_at: string
  ends_at: string
  price: number
  status: AppointmentStatus
  service_name: string
  duration_min: number
  customer_name: string
}

export interface BusinessHour {
  id: number
  weekday: number
  open_time: string | null
  close_time: string | null
  break_start: string | null
  break_end: string | null
  active: boolean
}

export interface SpecialHour {
  day: string
  closed: boolean
  open_time: string | null
  close_time: string | null
  break_start: string | null
  break_end: string | null
  note: string | null
}

export interface BlockedTime {
  id: string
  starts_at: string
  ends_at: string
  reason: string | null
}

export interface Product {
  id: string
  name: string
  description: string | null
  image_url: string | null
  price: number | null
  available: boolean
  created_at: string
}

export interface GalleryItem {
  id: string
  image_url: string
  caption: string | null
  sort: number
  created_at: string
}
