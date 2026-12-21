import Link from "next/link";

export default function StatCard({ label, value, note, href, cta, hot }) {
  return (
    <Link href={href} className="adm-stat">
      <div className="adm-stat-label">{label}</div>
      <div className="adm-stat-num">{value}</div>
      <div className="adm-stat-note">{note}</div>
      <span className="adm-stat-cta">{cta}</span>
    </Link>
  );
}