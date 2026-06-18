export function RiskBadge({ score }: { score: number }) {
  const band = score >= 80 ? "Critical" : score >= 55 ? "High" : score >= 25 ? "Medium" : "Low";
  const color = score >= 80 ? "bg-red-100 text-red-800" : score >= 55 ? "bg-orange-100 text-orange-800" : score >= 25 ? "bg-yellow-100 text-yellow-800" : "bg-emerald-100 text-emerald-800";
  return <span className={`rounded px-2.5 py-1 text-sm font-semibold ${color}`}>{band} Risk · {score}</span>;
}
