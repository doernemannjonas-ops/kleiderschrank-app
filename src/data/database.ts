/** Dünne Hülle um IndexedDB: Ablagen für Fotos im Browser dieses Geräts. */
const NAME = 'kleiderschrank'
const STORES = ['base', 'garments'] as const

type StoreName = (typeof STORES)[number]

let connection: Promise<IDBDatabase> | undefined

const finished = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

function open(): Promise<IDBDatabase> {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1)
    request.onupgradeneeded = () => STORES.forEach((store) => request.result.createObjectStore(store))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return connection
}

export async function read<T>(store: StoreName, key: string): Promise<T | undefined> {
  return finished<T | undefined>((await open()).transaction(store).objectStore(store).get(key))
}

export async function readAll<T>(store: StoreName): Promise<T[]> {
  return finished<T[]>((await open()).transaction(store).objectStore(store).getAll())
}

async function change(store: StoreName, action: (store: IDBObjectStore) => void): Promise<void> {
  const transaction = (await open()).transaction(store, 'readwrite')
  action(transaction.objectStore(store))
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    // z. B. wenn der Speicher des Geräts voll ist
    transaction.onabort = transaction.onerror = () => reject(transaction.error)
  })
}

export const write = (store: StoreName, key: string, value: unknown) => change(store, (s) => s.put(value, key))
export const remove = (store: StoreName, key: string) => change(store, (s) => s.delete(key))
export const clear = async () => {
  for (const store of STORES) await change(store, (s) => s.clear())
}
