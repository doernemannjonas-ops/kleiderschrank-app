import { Database } from './database'

/** Kopie der eigenen Daten auf diesem Gerät: schneller Start, auch ohne Netz. Abmelden löscht sie. */
export const deviceCache = new Database('kleiderschrank-konto', ['pictures', 'state'])

const PREFIX = 'kleiderschrank.konto.'

/** Kleine Angaben, die nur für dieses Gerät gelten */
export const deviceNotes = {
  read<T>(key: string): T | null {
    try {
      return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as T | null
    } catch {
      return null
    }
  },
  write: (key: string, value: unknown) => localStorage.setItem(PREFIX + key, JSON.stringify(value)),
  clear: () =>
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key)),
}
