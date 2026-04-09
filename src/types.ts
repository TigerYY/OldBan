export type Role = 'patient' | 'caregiver' | 'doctor' | 'admin'

export type MetricCode =
  | 'bp_systolic'
  | 'bp_diastolic'
  | 'hr'
  | 'bg_fasting'
  | 'bg_post_breakfast_2h'
  | 'bg_post_lunch_2h'
  | 'bg_post_dinner_2h'
  | 'bg_bedtime'

export type MeasurementRow = {
  id: string
  patient_id: string
  recorded_by_account_id: string
  metric_code: MetricCode
  metric_value: number
  unit: string | null
  measured_at: string
  note: string | null
  source: 'manual' | 'voice' | 'excel'
  created_at: string
}

export type Account = {
  id: string
  display_name: string
  role: Role
  pin_salt_b64: string
  pin_hash_b64: string
  patient_id: string | null
  created_at: string
}

export type Patient = {
  id: string
  label: string
  created_at: string
}

export type PatientLink = {
  id: string
  patient_id: string
  caregiver_account_id: string | null
  doctor_account_id: string | null
  status: 'active' | 'inactive'
  created_at: string
}
