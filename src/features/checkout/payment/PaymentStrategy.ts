export interface PaymentOrderInput {
    userId: string
    totalAmount: number
    deliveryAddress: string
}

export interface PaymentResult {
    paymentMethod: string
    orderStatus: string
}

export interface PaymentStrategy {
    id: string
    label: string
    description: string
    /** Runs before the order row is created. */
    pay(order: PaymentOrderInput): Promise<PaymentResult>
    /** Optional: online methods return a gateway URL once the order exists. */
    startOnlinePayment?(orderId: string): Promise<string>
}