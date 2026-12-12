import Link from 'next/link';
export function Shell({ name, role, children }: { name: string; role: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-[var(--green)] text-white md:w-56 p-4 space-y-2">
        <div className="font-bold">AV Creation</div>
        <div className="text-xs opacity-70">{name} · {role}</div>
        <Link className="block py-1" href="/dashboard">Dashboard</Link>
        <Link className="block py-1" href="/generate">Generate Item Code</Link>
        <Link className="block py-1" href="/decode">Decode Item Code</Link>
        <Link className="block py-1" href="/stock">Stock</Link>
      </aside>
      <main className="flex-1 p-4">{children}</main>
    </div>
  );
}
