import type { OrganizationSettingInputType } from '../types/organization-settings.types'

export function valueAsText(value: string | null): string {
  return value ?? ''
}

export function isCheckedValue(value: string | null): boolean {
  return value === '1' || value === 'true'
}

export function getInputType(item: { input_type?: OrganizationSettingInputType | null }): OrganizationSettingInputType {
  return item.input_type || 'input'
}

export function normalizeValueForInputType(inputType: OrganizationSettingInputType, raw: string): string | boolean {
  return inputType === 'checkbox' ? isCheckedValue(raw) : raw
}

/** Normalisasi nilai untuk perbandingan opsi (trim + lowercase). */
// utils/setting-value.ts
/* export function normalizeForCompare(value: string | null | undefined): string {
  let v = (value ?? '').trim().toLowerCase()

  // Kalau value berbentuk "key|label" atau "key::label", ambil key-nya saja
  const sepDouble = v.indexOf('::')
  if (sepDouble >= 0) v = v.slice(0, sepDouble).trim()
  else {
    const sepSingle = v.indexOf('|')
    if (sepSingle >= 0) v = v.slice(0, sepSingle).trim()
  }

  if (v === '1' || v === 'true' || v === 'ya') return 'true'
  if (v === '0' || v === 'false' || v === 'tidak') return 'false'
  return v
} */

export function normalizeForCompare(value: string | null | undefined): string {
  let v = (value ?? '').trim().toLowerCase()

  const sepDouble = v.indexOf('::')
  if (sepDouble > 0) {
    v = v.slice(0, sepDouble).trim()
  } else {
    const sepSingle = v.indexOf('|')
    // Hanya strip kalau ada karakter setelah '|' (hindari value '|' murni)
    if (sepSingle > 0 && sepSingle < v.length - 1) {
      v = v.slice(0, sepSingle).trim()
    }
  }

  if (v === '1' || v === 'true' || v === 'ya') return 'true'
  if (v === '0' || v === 'false' || v === 'tidak') return 'false'
  return v
}
