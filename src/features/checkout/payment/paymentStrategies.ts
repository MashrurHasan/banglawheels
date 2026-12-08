import type { PaymentStrategy } from './PaymentStrategy'
import { CodPayment } from './CodPayment'
import { SslcommerzPayment } from './SslcommerzPayment'

const strategies: PaymentStrategy[] = [new CodPayment(), new SslcommerzPayment()]

export const DEFAULT_STRATEGY_ID = 'cod'

export function getPaymentStrategies(): PaymentStrategy[] {
    return strategies
}

export function getStrategy(id: string): PaymentStrategy {
    return strategies.find((s) => s.id === id) ?? strategies[0]
}