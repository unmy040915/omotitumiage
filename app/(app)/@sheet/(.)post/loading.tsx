/** ＋を押してすぐシートの枠を出す（データが届くまで待たせない） */
export default function SheetLoading() {
  return (
    <div className="fixed inset-0 z-40 mx-auto max-w-[480px]" aria-busy="true" aria-label="投稿フォームを読み込み中">
      <div className="dim absolute inset-0 bg-[rgba(42,36,32,0.45)]" />
      <section className="sheet absolute inset-x-0 top-[52px] bottom-0 flex flex-col gap-3 rounded-t-[26px] bg-cream px-5 pt-2">
        <div className="flex justify-center" aria-hidden="true">
          <span className="h-[5px] w-[38px] rounded-full bg-line-2" />
        </div>
        <div className="h-11" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card h-[58px] animate-pulse rounded-[18px]" />
        ))}
      </section>
    </div>
  )
}
