import { Link } from "react-router-dom";

// Cadre commun des pages admin : polices, titre, lien de retour
export default function AdminShell({ title, subtitle, back = true, children }) {
  return (
    <div>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=DM+Sans:wght@400;500;600&display=swap');
        .admin-root { font-family: 'DM Sans', system-ui, sans-serif; }
        .admin-title { font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
      `}</style>

      <div className="admin-root">
        {back && (
          <Link
            to="/admin"
            className="mb-3 inline-block text-sm font-semibold text-[#5B3FE0] hover:underline"
          >
            ← Tableau de bord
          </Link>
        )}
        <div className="mb-6">
          <h1 className="admin-title text-3xl font-extrabold text-[#1B1464]">{title}</h1>
          {subtitle && <p className="mt-1 text-slate-600">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}