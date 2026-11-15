interface Props {
  sprint: number
}

export default function ComingSoonPage({ sprint }: Props) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-4 px-4">
      <span className="text-6xl">🏁</span>
      <h1 className="text-2xl font-bold text-hw-dark">Coming in Sprint {sprint}</h1>
      <p className="text-gray-500 max-w-sm">
        This feature is not yet available in the current sprint demo. It will be unlocked
        when <strong>VITE_SPRINT_LEVEL</strong> is set to&nbsp;{sprint} or higher.
      </p>
      <a href="/" className="btn-primary mt-2 inline-block">← Back to Shop</a>
    </div>
  )
}
