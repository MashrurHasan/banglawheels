export interface PaymentOrderInput {
    userId: string
    totalAmount: number
    deliveryAddress: string
}

export interface PaymentResult {
    paymentMethod: string
    orderStatus: string
}

// The Strategy interface: every payment method must follow this shape.
export interface PaymentStrategy {
    id: string
    label: string
    description: string
    pay(order: PaymentOrderInput): Promise<PaymentResult>
}