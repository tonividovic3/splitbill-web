export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-6"
        style={{ background: 'linear-gradient(135deg, #7857FF, #4F37CC)', boxShadow: '0 6px 24px rgba(120,87,255,0.4)' }}
      >
        🧾
      </div>
      <h1 className="text-3xl font-extrabold mb-3" style={{ color: '#F0F0FF' }}>SplitBill</h1>
      <p className="text-base max-w-xs" style={{ color: '#8B8BAD' }}>
        Split restaurant bills with friends. Scan the QR code on your table to get started.
      </p>
    </main>
  )
}
