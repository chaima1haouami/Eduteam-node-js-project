import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setDone(data.message);
    } catch (err) {
      setError(err.response?.data?.message || "Une erreur est survenue");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fp-root flex min-h-screen items-center justify-center bg-[#F6F5FB] p-4">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=DM+Sans:wght@400;500;600&display=swap');
        .fp-root { font-family: 'DM Sans', system-ui, sans-serif; }
        .fp-title { font-family: 'Bricolage Grotesque', system-ui, sans-serif; }
      `}</style>

      <main className="w-full max-w-md rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200/70">
        <Link to="/login" className="text-sm font-semibold text-[#5B3FE0] underline-offset-4 hover:underline">
          ← Retour à la connexion
        </Link>
        <h1 className="fp-title mt-4 text-3xl font-extrabold text-[#1B1464]">Mot de passe oublié</h1>
        <p className="mt-2 text-slate-600">
          Saisissez l'email de votre compte. L'administrateur sera prévenu et vous communiquera un mot de passe
          temporaire.
        </p>

        {done ? (
          <p role="status" className="mt-6 rounded-xl bg-green-50 px-4 py-4 text-green-800">
            {done}
          </p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Adresse email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20"
              />
            </div>
            <button
              disabled={loading}
              className="w-full rounded-xl bg-[#1B1464] px-4 py-3.5 font-semibold text-white transition hover:bg-[#2a1f9a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Envoi…" : "Prévenir l'administrateur"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}