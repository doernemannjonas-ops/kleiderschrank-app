import { createContext } from 'react'
import type { Account } from './useAccount'

export const AccountContext = createContext<Account | null>(null)
