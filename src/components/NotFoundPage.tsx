export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-4 px-4">
      <span className="text-6xl">🔍</span>
      <h1 className="text-2xl font-bold text-hw-dark">404 – Page Not Found</h1>
      <p className="text-gray-500">The page you're looking for doesn't exist.</p>
      <a href="/" className="btn-primary mt-2 inline-block">← Back to Shop</a>
    </div>
  )
}
