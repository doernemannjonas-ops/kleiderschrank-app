const finished = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/** Dünne Hülle um IndexedDB: benannte Ablagen für Bilder und Daten im Browser dieses Geräts. */
export class Database<Store extends string> {
  private readonly name: string
  private readonly stores: readonly Store[]
  private connection: Promise<IDBDatabase> | undefined

  constructor(name: string, stores: readonly Store[]) {
    this.name = name
    this.stores = stores
  }

  private open(): Promise<IDBDatabase> {
    this.connection ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, 1)
      request.onupgradeneeded = () => this.stores.forEach((store) => request.result.createObjectStore(store))
      request.onsuccess = () => {
        const database = request.result
        // Löscht ein anderer Tab die Datenbank, darf diese Verbindung ihn nicht aufhalten
        database.onversionchange = () => {
          database.close()
          this.connection = undefined
        }
        resolve(database)
      }
      request.onerror = () => reject(request.error)
    })
    return this.connection
  }

  async read<T>(store: Store, key: string): Promise<T | undefined> {
    return finished<T | undefined>((await this.open()).transaction(store).objectStore(store).get(key))
  }

  async readAll<T>(store: Store): Promise<T[]> {
    return finished<T[]>((await this.open()).transaction(store).objectStore(store).getAll())
  }

  async keys(store: Store): Promise<string[]> {
    return finished((await this.open()).transaction(store).objectStore(store).getAllKeys()) as Promise<string[]>
  }

  write(store: Store, key: string, value: unknown): Promise<void> {
    return this.change(store, (s) => s.put(value, key))
  }

  remove(store: Store, keys: string[]): Promise<void> {
    return this.change(store, (s) => keys.forEach((key) => s.delete(key)))
  }

  /** Löscht die ganze Datenbank von diesem Gerät. */
  async drop(): Promise<void> {
    ;(await this.connection)?.close()
    this.connection = undefined
    await finished(indexedDB.deleteDatabase(this.name))
  }

  private async change(store: Store, action: (store: IDBObjectStore) => void): Promise<void> {
    const transaction = (await this.open()).transaction(store, 'readwrite')
    action(transaction.objectStore(store))
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      // z. B. wenn der Speicher des Geräts voll ist
      transaction.onabort = transaction.onerror = () => reject(transaction.error)
    })
  }
}
