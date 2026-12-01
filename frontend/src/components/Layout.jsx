import { useEffect } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { logout, refreshMe } from "../features/authSlice";
import Icon from "./Icon";

const ROLE_LABEL = { etudiant: "Étudiant", encadrant: "Encadrant", admin: "Administrateur" };

const NAV_ADMIN = [
  { to: "/admin", label: "Tableau de bord", icon: "layout", end: true },
  { to: "/admin/users", label: "Gestion des utilisateurs", icon: "users" },
  { to: "/admin/projects", label: "Historique des projets", icon: "clock" },
];
const NAV_USER = [{ to: "/projects", label: "Mes projets", icon: "files" }];

const initials = (nom = "") =>
  nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

export default function Layout() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = user?.role === "admin";
  const nav = isAdmin ? NAV_ADMIN : NAV_USER;

  // Relit le profil à chaque ouverture : rôle à jour, compte désactivé, etc.
  useEffect(() => {
    dispatch(refreshMe());
  }, [dispatch]);

  // Mot de passe temporaire : l'utilisateur doit d'abord en choisir un nouveau
  if (user?.mustChangePassword && location.pathname !== "/profile") {
    return <Navigate to="/profile" replace />;
  }

  const handleLogout = () => {
    dispatch(logout());
    navigate("/login");
  };

  return (
    <div className="app-root min-h-screen bg-[#F6F5FB] text-slate-800">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=DM+Sans:wght@400;500;600&display=swap');
        .app-root { font-family: 'DM Sans', system-ui, sans-serif; }
        .pd-title, .admin-title { font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
      `}</style>

      <a
        href="#contenu"
        className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-semibold text-[#1B1464] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Aller au contenu
      </a>

      <header className="sticky top-0 z-40 bg-[#1B1464] shadow-lg shadow-[#1B1464]/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link to={isAdmin ? "/admin" : "/projects"} className="flex items-center gap-2.5">
            <span className="admin-title flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFD23F] text-lg font-extrabold text-[#1B1464]">
              E
            </span>
            <span className="admin-title text-xl font-extrabold text-white">Eduteam</span>
          </Link>

          <nav aria-label="Navigation principale" className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon name={item.icon} className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/profile"
              aria-label="Mon profil"
              className="flex items-center gap-2.5 rounded-xl px-2 py-1 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#FFD23F]"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFD23F] text-sm font-bold text-[#1B1464]"
                aria-hidden="true"
              >
                {initials(user?.nom)}
              </span>
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-semibold text-white">{user?.nom}</p>
                <p className="text-xs text-white/60">{ROLE_LABEL[user?.role] || user?.role}</p>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-[#FFD23F]"
            >
              <Icon name="logout" className="h-4 w-4" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      <main id="contenu" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {user?.demandeRole === "en_attente" && (
          <p role="status" className="mb-5 rounded-2xl bg-amber-50 px-5 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            Votre demande pour devenir <strong>encadrant</strong> est en attente de validation par l'administrateur.
            En attendant, vous avez les droits d'un étudiant.
          </p>
        )}
        {user?.demandeRole === "refusee" && (
          <p role="status" className="mb-5 rounded-2xl bg-red-50 px-5 py-3 text-sm text-red-800 ring-1 ring-red-200">
            Votre demande de rôle d'encadrant a été refusée. Vous pouvez en refaire une depuis{" "}
            <Link to="/profile" className="font-semibold underline">votre profil</Link>.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}