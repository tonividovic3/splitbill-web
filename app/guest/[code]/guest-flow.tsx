'use client'

import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import type { Session, PaymentMethod } from '@/lib/types'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

function fmt(amount: number, currency = 'EUR') {
  return new Intl.NumberFormat('en', {
    style: 'currency', currency,
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amount)
}

async function sendPush(token: string, title: string, body: string) {
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ to: token, title, body, sound: 'default' }),
    })
  } catch {}
}

type Screen = 'name' | 'select' | 'confirmed'

// ─── Shared colours ────────────────────────────────────────────────────────────
const BG    = '#08081A'
const CARD  = '#0F0F23'
const CARD2 = '#161630'
const BORDER = '#1E1E3F'
const TEXT  = '#F0F0FF'
const TSEC  = '#8B8BAD'
const TMUT  = '#52526B'
const ACC   = '#7857FF'
const ACCS  = 'rgba(120,87,255,0.15)'
const ACCG  = 'rgba(120,87,255,0.08)'
const SUCC  = '#34D399'

export default function GuestFlow({ session }: { session: Session }) {
  const [screen, setScreen] = useState<Screen>('name')
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [tipPct, setTipPct] = useState(0)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  const isTrip = session.session_type === 'trip'
  const payMethods: PaymentMethod[] = session.owner_payment_methods || []

  // Compute total inline — no state needed
  const baseTotal = isTrip
    ? session.total / (session.trip_people || 2)
    : [...selected].reduce((s, id) => {
        const item = session.items.find(it => it.id === id)
        return s + (item ? item.price : 0)
      }, 0)
  const myTotal = parseFloat((baseTotal * (1 + tipPct / 100)).toFixed(2))

  function toggle(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function confirm() {
    if (!name.trim()) return
    if (!isTrip && selected.size === 0) return
    setSaving(true)

    const payload = {
      session_code: session.code,
      guest_name: name.trim(),
      item_ids: isTrip ? [] : [...selected],
      total: myTotal,
      tip_percent: tipPct,
      confirmed: true,
    }

    const { data: existing } = await supabase
      .from('selections')
      .select('id')
      .eq('session_code', session.code)
      .eq('guest_name', name.trim())
      .single()

    if (existing) {
      await supabase.from('selections').update(payload).eq('id', existing.id)
    } else {
      await supabase.from('selections').insert(payload)
    }

    if (session.owner_push_token) {
      await sendPush(
        session.owner_push_token,
        '💰 New payment confirmed!',
        `${name.trim()} confirmed ${fmt(myTotal, session.currency)}`
      )
    }

    setSaving(false)
    setScreen('confirmed')
  }

  async function pay(pm: PaymentMethod) {
    if (pm.type === 'revolut') {
      const note = encodeURIComponent(`${session.name} - ${name}`)
      window.open(
        `https://revolut.me/${pm.value}?amount=${myTotal}&currency=${session.currency || 'EUR'}&description=${note}`,
        '_blank'
      )
    } else {
      await navigator.clipboard.writeText(pm.value)
      setCopied(pm.id)
      setTimeout(() => setCopied(null), 2000)
    }
  }

  // ── Name screen ──────────────────────────────────────────────────────────────
  if (screen === 'name') return (
    <main className="min-h-screen flex flex-col items-center justify-center p-7" style={{ backgroundColor: BG }}>
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-5"
        style={{ background: 'linear-gradient(135deg, #7857FF, #4F37CC)', boxShadow: '0 6px 24px rgba(120,87,255,0.4)' }}
      >
        {isTrip ? '✈️' : '🧾'}
      </div>

      <h1 className="text-2xl font-bold text-center mb-2" style={{ color: TEXT }}>{session.name}</h1>
      <p className="text-sm text-center mb-4" style={{ color: TSEC }}>{session.owner_name} invites you to split the bill</p>

      {isTrip && (
        <div className="rounded-xl px-4 py-2 mb-4 text-sm font-semibold text-center" style={{ backgroundColor: ACCS, border: `1px solid rgba(120,87,255,0.25)`, color: ACC }}>
          Trip mode · {session.trip_people} people · {fmt(session.total / (session.trip_people || 2), session.currency)} each
        </div>
      )}

      <div className="w-full max-w-sm mt-4 flex flex-col gap-3">
        <label className="text-xs font-bold tracking-widest" style={{ color: TMUT }}>YOUR NAME</label>
        <input
          className="w-full rounded-xl px-4 py-3.5 text-base outline-none"
          style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: TEXT }}
          placeholder="Enter your name…"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && name.trim() && setScreen('select')}
          autoFocus
        />
        <button
          className="w-full rounded-xl py-4 font-bold text-base text-white transition-opacity"
          style={{
            background: name.trim() ? 'linear-gradient(90deg, #7857FF, #5537EE)' : CARD2,
            opacity: name.trim() ? 1 : 0.5,
          }}
          disabled={!name.trim()}
          onClick={() => name.trim() && setScreen('select')}
        >
          Continue →
        </button>
      </div>
    </main>
  )

  // ── Select screen ────────────────────────────────────────────────────────────
  if (screen === 'select') return (
    <main className="min-h-screen pb-12" style={{ backgroundColor: BG }}>
      <div className="max-w-sm mx-auto px-5 pt-6 flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            className="w-9 h-9 rounded-xl flex items-center justify-center text-base flex-shrink-0"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: TSEC }}
            onClick={() => setScreen('name')}
          >←</button>
          <div>
            <p className="font-bold text-base" style={{ color: TEXT }}>Hi, {name}! 👋</p>
            <p className="text-sm" style={{ color: TSEC }}>{session.name}</p>
          </div>
        </div>

        {/* Trip mode card */}
        {isTrip ? (
          <div className="rounded-2xl p-6 text-center flex flex-col gap-3" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="text-4xl">✈️</div>
            <p className="text-lg font-bold" style={{ color: TEXT }}>Trip Mode</p>
            <p className="text-sm" style={{ color: TSEC }}>The total is split equally between {session.trip_people} people</p>
            <div className="flex justify-between items-center pt-4 mt-1" style={{ borderTop: `1px solid ${BORDER}` }}>
              <span style={{ color: TSEC }}>Your share</span>
              <span className="text-2xl font-extrabold" style={{ color: ACC }}>
                {fmt(session.total / (session.trip_people || 2), session.currency)}
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* Item list */}
            <div>
              <p className="text-xs font-bold tracking-widest mb-3" style={{ color: TMUT }}>WHAT DID YOU HAVE?</p>
              <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
                {session.items.map((item, idx) => {
                  const isSel = selected.has(item.id)
                  return (
                    <button
                      key={item.id}
                      className="w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors"
                      style={{
                        borderBottom: idx < session.items.length - 1 ? `1px solid ${BORDER}` : 'none',
                        backgroundColor: isSel ? ACCG : 'transparent',
                      }}
                      onClick={() => toggle(item.id)}
                    >
                      {/* Checkbox */}
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{
                          border: `2px solid ${isSel ? ACC : BORDER}`,
                          backgroundColor: isSel ? ACC : CARD2,
                        }}
                      >
                        {isSel && <span className="text-white font-bold" style={{ fontSize: 11 }}>✓</span>}
                      </div>
                      <span className="flex-1 text-sm" style={{ color: isSel ? TEXT : TSEC }}>{item.name}</span>
                      {item.qty > 1 && (
                        <span className="text-xs px-1.5 py-0.5 rounded" style={{ backgroundColor: CARD2, color: TMUT }}>
                          ×{item.qty}
                        </span>
                      )}
                      <span className="text-sm font-bold flex-shrink-0" style={{ color: isSel ? TEXT : TSEC }}>
                        {fmt(item.price, session.currency)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* Tip */}
        <div>
          <p className="text-xs font-bold tracking-widest mb-3" style={{ color: TMUT }}>TIP</p>
          <div className="grid grid-cols-4 gap-2">
            {[0, 10, 15, 20].map(pct => (
              <button
                key={pct}
                className="py-3 rounded-xl text-sm font-semibold transition-all"
                style={{
                  backgroundColor: tipPct === pct ? ACCS : CARD,
                  border: `1px solid ${tipPct === pct ? ACC : BORDER}`,
                  color: tipPct === pct ? ACC : TMUT,
                }}
                onClick={() => setTipPct(pct)}
              >
                {pct === 0 ? 'None' : `${pct}%`}
              </button>
            ))}
          </div>
        </div>

        {/* Total bar */}
        <div className="flex justify-between items-center rounded-xl p-4" style={{ backgroundColor: '#13103a', border: `1px solid ${BORDER}` }}>
          <div>
            <p className="text-sm" style={{ color: TSEC }}>My total</p>
            {tipPct > 0 && <p className="text-xs mt-0.5" style={{ color: TMUT }}>incl. {tipPct}% tip</p>}
          </div>
          <span className="text-2xl font-extrabold" style={{ color: TEXT }}>{fmt(myTotal, session.currency)}</span>
        </div>

        {/* Confirm button */}
        <button
          className="w-full rounded-xl py-4 font-bold text-base text-white transition-all"
          style={{
            background: (!isTrip && selected.size === 0) || saving ? CARD2 : 'linear-gradient(90deg, #7857FF, #5537EE)',
            opacity: (!isTrip && selected.size === 0) ? 0.5 : 1,
          }}
          disabled={(!isTrip && selected.size === 0) || saving}
          onClick={confirm}
        >
          {saving
            ? <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            : '✓ Confirm selection'
          }
        </button>
      </div>
    </main>
  )

  // ── Confirmed screen ─────────────────────────────────────────────────────────
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6" style={{ backgroundColor: BG }}>
      <div className="w-full max-w-sm flex flex-col items-center gap-5">
        {/* Success circle */}
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center text-3xl"
          style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)', boxShadow: '0 8px 28px rgba(52,211,153,0.4)' }}
        >
          ✓
        </div>

        <div className="text-center">
          <h2 className="text-2xl font-extrabold mb-1" style={{ color: TEXT }}>All done!</h2>
          <p className="text-sm" style={{ color: TSEC }}>Now send the money to {session.owner_name}</p>
        </div>

        {/* Amount */}
        <div className="w-full flex justify-between items-center rounded-xl p-4" style={{ backgroundColor: '#13103a', border: `1px solid ${BORDER}` }}>
          <span className="text-sm" style={{ color: TSEC }}>Amount to pay</span>
          <span className="text-2xl font-extrabold" style={{ color: TEXT }}>{fmt(myTotal, session.currency)}</span>
        </div>

        {/* Payment methods */}
        <div className="w-full flex flex-col gap-2">
          {payMethods.length > 0 ? payMethods.map(pm => (
            <button
              key={pm.id}
              className="w-full flex items-center gap-3 rounded-xl px-4 py-3.5 text-left transition-all"
              style={{
                background: pm.is_default ? 'linear-gradient(90deg, #7857FF, #5537EE)' : CARD,
                border: `1px solid ${BORDER}`,
              }}
              onClick={() => pay(pm)}
            >
              <span className="text-xl flex-shrink-0">
                {pm.type === 'revolut' ? '💳' : pm.type === 'iban' ? '🏦' : '🅿️'}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: TEXT }}>{pm.label}</p>
                <p className="text-xs mt-0.5" style={{ color: pm.is_default ? 'rgba(255,255,255,0.65)' : TSEC }}>
                  {copied === pm.id
                    ? '✓ Copied!'
                    : pm.type === 'revolut' ? 'Open Revolut' : `Copy ${pm.type.toUpperCase()}`}
                </p>
              </div>
              <span className="flex-shrink-0" style={{ color: pm.is_default ? '#fff' : TSEC }}>→</span>
            </button>
          )) : (
            <div className="rounded-xl p-5 text-center" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
              <p className="text-sm" style={{ color: TSEC }}>Contact {session.owner_name} directly to arrange payment.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
