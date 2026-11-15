import { SPRINT_LEVEL } from '../config/sprints'

export default function Footer() {
  return (
    <footer className="bg-hw-dark text-gray-400 text-sm py-6 mt-auto">
      <div className="container mx-auto px-4 max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© {new Date().getFullYear()} BanglaWheels – CSE 412 Project</span>
        <span className="inline-flex items-center gap-1 bg-hw-red/20 text-hw-red border border-hw-red/40 rounded-full px-3 py-0.5 text-xs font-semibold">
          Sprint {SPRINT_LEVEL} demo
        </span>
      </div>
    </footer>
  )
}
