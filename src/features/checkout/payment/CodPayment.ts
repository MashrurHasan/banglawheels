import type {
    PaymentOrderInput,
    PaymentResult,
    PaymentStrategy,
} from './PaymentStrategy'

// Concrete strategy: Cash on Delivery.
export class CodPayment implements PaymentStrategy {
    readonly id = 'cod'
    readonly label = 'Cash on Delivery (COD)'
    readonly description =
        'Pay cash directly to the delivery agent when you receive your Hot Wheels cars.'

    async pay(_order: PaymentOrderInput): Promise<PaymentResult> {
        return { paymentMethod: 'COD', orderStatus: 'Pending' }
    }
}