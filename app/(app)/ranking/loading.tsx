/** ランキングを開いたときの読み込み中（ホームのカードではなく、ランキングの形で待たせる） */
export default function RankingLoading() {
  return (
    <main className="flex min-h-dvh flex-col gap-3 px-5 pt-[18px]" aria-busy="true" aria-label="ランキングを読み込み中">
      <h1 className="m-0 font-maru text-[22px] font-bold">ランキング</h1>
      <div className="h-12 rounded-full bg-sand" />
      <div className="h-[34px] w-48 animate-pulse rounded-full bg-sand" />
      <div className="card h-[420px] animate-pulse rounded-3xl" />
    </main>
  )
}
