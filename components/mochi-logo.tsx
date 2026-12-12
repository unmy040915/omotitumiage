export function MochiLogo({ color = '#C8402E' }: { color?: string }) {
  return (
    <div className="flex flex-col items-center" aria-hidden="true">
      <div className="relative z-[3] -mb-1 h-[18px] w-5 rounded-full bg-mikan" />
      <div className="mochi z-[2] h-7 w-[58px]" />
      <div className="mochi z-[1] -mt-[11px] h-[34px] w-20" style={{ boxShadow: 'inset 0 -6px 0 #F3ECDF' }} />
      <div className="-mt-[5px] h-3 w-[100px] rounded" style={{ background: color }} />
    </div>
  )
}
