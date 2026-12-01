import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import api from "../services/api";
import { setUser } from "../features/authSlice";

const ROLE_LABEL = { etudiant: "Étudiant", encadrant: "Encadrant", admin: "Administrateur" };

const CARD = "rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 sm:p-8";
const field =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-[#5B3FE0] focus:ring-4 focus:ring-[#5B3FE0]/20 disabled:bg-slate-100 disabled:text-slate-500";
const label = "mb-1.5 block text-sm font-medium text-slate-700";
const primary =
  "rounded-xl bg-[#1B1464] px-6 py-3 font-semibold text-white transition hover:bg-[#2a1f9a] disabled:cursor-not-allowed disabled:opacity-60";

const initials = (nom = "") =>
  nom
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

function Message({ msg }) {
  if (!msg) return null;
  return (
    <p
      role={msg.type === "err" ? "alert" : "status"}
      className={`mb-4 rounded-xl px-4 py-3 text-sm ${
        msg.type === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
      }`}
    >
      {msg.text}
    </p>
  );
}

export default function Profile() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const forced = Boolean(user?.mustChangePassword);

  const [info, setInfo] = useState({ nom: user?.nom || "", filiere: user?.filiere || "" });
  const [infoMsg, setInfoMsg] = useState(null);
  const [infoSaving, setInfoSaving] = useState(false);

  const [pwd, setPwd] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [pwdMsg, setPwdMsg] = useState(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  const [reqMsg, setReqMsg] = useState(null);
  const [reqSaving, setReqSaving] = useState(false);

  const errText = (e) => e.response?.data?.message || "Une erreur est survenue";

  const saveInfo = async (e) => {
    e.preventDefault();
    setInfoMsg(null);
    setInfoSaving(true);
    try {
      const { data } = await api.patch("/auth/profile", info);
      dispatch(setUser({ ...user, ...data.user }));
      setInfoMsg({ type: "ok", text: "Profil mis à jour" });
    } catch (err) {
      setInfoMsg({ type: "err", text: errText(err) });
    } finally {
      setInfoSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwdMsg(null);
    if (pwd.newPassword.length < 6) {
      return setPwdMsg({ type: "err", text: "Le nouveau mot de passe doit contenir au moins 6 caractères" });
    }
    if (pwd.newPassword !== pwd.confirm) {
      return setPwdMsg({ type: "err", text: "La confirmation ne correspond pas au nouveau mot de passe" });
    }
    setPwdSaving(true);
    try {
      const { data } = await api.patch("/auth/password", {
        currentPassword: pwd.currentPassword,
        newPassword: pwd.newPassword,
      });
      dispatch(setUser({ ...user, ...data.user }));
      setPwd({ currentPassword: "", newPassword: "", confirm: "" });
      setPwdMsg({ type: "ok", text: "Mot de passe modifié" });
      if (forced) navigate(user.role === "admin" ? "/admin" : "/projects", { replace: true });
    } catch (err) {
      setPwdMsg({ type: "err", text: errText(err) });
    } finally {
      setPwdSaving(false);
    }
  };

  const requestSupervisor = async () => {
    setReqMsg(null);
    setReqSaving(true);
    try {
      const { data } = await api.post("/auth/demande-encadrant");
      dispatch(setUser({ ...user, ...data.user }));
      setReqMsg({ type: "ok", text: "Demande envoyée à l'administrateur" });
    } catch (err) {
      setReqMsg({ type: "err", text: errText(err) });
    } finally {
      setReqSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="pd-title text-3xl font-extrabold text-[#1B1464] sm:text-4xl">Mon profil</h1>

      {forced && (
        <p role="alert" className="rounded-2xl bg-amber-50 px-5 py-4 text-amber-900 ring-1 ring-amber-200">
          <strong>Votre mot de passe est temporaire.</strong> Choisissez un nouveau mot de passe ci-dessous pour
          continuer à utiliser Eduteam.
        </p>
      )}

      {/* Identité */}
      <section className={`${CARD} flex flex-wrap items-center gap-5`}>
        <span
          className="pd-title flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#FFD23F] text-3xl font-extrabold text-[#1B1464]"
          aria-hidden="true"
        >
          {initials(user.nom)}
        </span>
        <div className="min-w-0">
          <h2 className="pd-title truncate text-2xl font-extrabold text-[#1B1464]">{user.nom}</h2>
          <p className="truncate text-slate-600">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#5B3FE0]/10 px-3 py-1 text-xs font-semibold text-[#5B3FE0]">
              {ROLE_LABEL[user.role] || user.role}
            </span>
            {user.createdAt && (
              <span className="text-xs text-slate-500">
                Membre depuis le {new Date(user.createdAt).toLocaleDateString("fr-FR")}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Informations */}
      <section className={CARD}>
        <h2 className="pd-title mb-4 text-xl font-extrabold text-[#1B1464]">Informations personnelles</h2>
        <Message msg={infoMsg} />
        <form onSubmit={saveInfo} className="space-y-4">
          <div>
            <label htmlFor="nom" className={label}>Nom complet</label>
            <input
              id="nom"
              required
              minLength={2}
              className={field}
              value={info.nom}
              onChange={(e) => setInfo({ ...info, nom: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="email" className={label}>
              Email <span className="font-normal text-slate-500">(non modifiable)</span>
            </label>
            <input id="email" className={field} value={user.email} disabled />
          </div>
          <div>
            <label htmlFor="filiere" className={label}>
              Filière <span className="font-normal text-slate-500">(facultatif)</span>
            </label>
            <input
              id="filiere"
              className={field}
              value={info.filiere}
              onChange={(e) => setInfo({ ...info, filiere: e.target.value })}
            />
          </div>
          <button disabled={infoSaving} className={primary}>
            {infoSaving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </form>
      </section>

      {/* Mot de passe */}
      <section className={CARD}>
        <h2 className="pd-title mb-4 text-xl font-extrabold text-[#1B1464]">Mot de passe</h2>
        <Message msg={pwdMsg} />
        <form onSubmit={savePassword} className="space-y-4">
          <div>
            <label htmlFor="currentPassword" className={label}>
              {forced ? "Mot de passe temporaire reçu" : "Mot de passe actuel"}
            </label>
            <input
              id="currentPassword"
              type="password"
              required
              autoComplete="current-password"
              className={field}
              value={pwd.currentPassword}
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="newPassword" className={label}>
                Nouveau mot de passe <span className="font-normal text-slate-500">(6 caractères min.)</span>
              </label>
              <input
                id="newPassword"
                type="password"
                required
                autoComplete="new-password"
                className={field}
                value={pwd.newPassword}
                onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="confirm" className={label}>Confirmer</label>
              <input
                id="confirm"
                type="password"
                required
                autoComplete="new-password"
                className={field}
                value={pwd.confirm}
                onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })}
              />
            </div>
          </div>
          <button disabled={pwdSaving} className={primary}>
            {pwdSaving ? "Modification…" : "Changer le mot de passe"}
          </button>
        </form>
      </section>

      {/* Demande du rôle d'encadrant (étudiants uniquement) */}
      {user.role === "etudiant" && (
        <section className={CARD}>
          <h2 className="pd-title mb-2 text-xl font-extrabold text-[#1B1464]">Devenir encadrant</h2>
          <p className="mb-4 text-slate-600">
            Les encadrants peuvent suivre les projets des étudiants et laisser des commentaires. Ce rôle est
            attribué après validation par l'administrateur.
          </p>
          <Message msg={reqMsg} />
          {user.demandeRole === "en_attente" ? (
            <span className="inline-block rounded-full bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800">
              Demande en attente de validation
            </span>
          ) : (
            <>
              {user.demandeRole === "refusee" && (
                <p className="mb-3 text-sm text-red-700">Votre précédente demande a été refusée.</p>
              )}
              <button onClick={requestSupervisor} disabled={reqSaving} className={primary}>
                {reqSaving ? "Envoi…" : "Demander le rôle d'encadrant"}
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
}