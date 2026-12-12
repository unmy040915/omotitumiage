export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="m-0 rounded-xl bg-[#FBE7E2] px-3.5 py-2.5 text-[13px] leading-[1.7] text-danger">
      {children}
    </p>
  )
}
