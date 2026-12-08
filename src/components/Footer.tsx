export default function Footer() {
  return (
    <footer className="bg-hw-dark text-gray-400 text-sm py-6 mt-auto">
      <div className="container mx-auto px-4 max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© {new Date().getFullYear()} BanglaWheels – CSE 412 Project</span>
      </div>
    </footer>
  )
}