export interface SettingOption {
  value: string
  label: string
}

const cache = new WeakMap<object, SettingOption[]>()

export function parseOptions(options: string | null | undefined): SettingOption[] {
  if (!options) return []

  const key = { v: options }
  const hit = cache.get(key)
  if (hit) return hit

  const parsed = String(options)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map<SettingOption>((line) => {
      const sep = line.indexOf('|')
      if (sep < 0) return { value: line, label: line }
      return { value: line.slice(0, sep).trim(), label: line.slice(sep + 1).trim() }
    })
    .filter((o) => o.value !== '')

  cache.set(key, parsed)
  return parsed
}
