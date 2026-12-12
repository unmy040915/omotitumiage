export default function Loading() {
  return (
    <main className="flex min-h-dvh flex-col gap-3 px-5 pt-[90px]" aria-busy="true" aria-label="読み込み中">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card h-[150px] animate-pulse rounded-[20px]" />
      ))}
    </main>
  )
}
