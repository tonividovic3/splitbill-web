import { createClient } from '@supabase/supabase-js'
import type { Session } from '@/lib/types'
import GuestFlow from './guest-flow'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default async function GuestPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params

  const { data: session } = await supabase
    .from('sessions')
    .select('*')
    .eq('code', code.toUpperCase())
    .single<Session>()

  if (!session) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <h1 className="text-xl font-bold mb-2" style={{ color: '#F0F0FF' }}>Session not found</h1>
        <p className="text-sm" style={{ color: '#8B8BAD' }}>
          This link may have expired or the code <strong style={{ color: '#F0F0FF' }}>{code.toUpperCase()}</strong> is invalid.
        </p>
      </main>
    )
  }

  return <GuestFlow session={session} />
}
