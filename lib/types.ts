export type PaymentMethod = {
  id: string
  type: 'iban' | 'revolut' | 'paypal'
  label: string
  value: string
  is_default: boolean
}

export type Item = {
  id: string
  name: string
  price: number
  qty: number
}

export type Session = {
  id: string
  code: string
  name: string
  items: Item[]
  owner_id: string
  owner_name: string
  owner_payment_methods: PaymentMethod[]
  owner_push_token?: string
  currency: string
  total: number
  session_type?: 'split' | 'trip' | 'restaurant'
  trip_people?: number
  table_number?: string
  restaurant_name?: string
}
