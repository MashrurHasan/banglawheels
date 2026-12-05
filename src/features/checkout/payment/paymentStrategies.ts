import type { PaymentStrategy } from './PaymentStrategy'
import { CodPayment } from './CodPayment'

// Registry of available payment methods.
// To add a new payment method: create a class that implements
// PaymentStrategy, then add one instance to this list. Nothing else changes.
const strategies: PaymentStrategy[] = [new CodPayment()]

export const DEFAULT_STRATEGY_ID = 'cod'

export function getPaymentStrategies(): PaymentStrategy[] {
    return strategies
}

export function getStrategy(id: string): PaymentStrategy {
    const found = strategies.find((s) => s.id === id)
    if (!found) {
        throw new Error(`Unknown payment method: ${id}`)
    }
    return found
}