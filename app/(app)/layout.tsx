import { BottomNav } from '@/components/bottom-nav'

export default function AppLayout({ children, sheet }: { children: React.ReactNode; sheet: React.ReactNode }) {
  return (
    <>
      {children}
      {sheet}
      <BottomNav />
    </>
  )
}
