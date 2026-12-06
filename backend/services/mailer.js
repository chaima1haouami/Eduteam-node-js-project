import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const escapeHtml = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const FROM = () => process.env.MAIL_FROM || "Eduteam <onboarding@resend.dev>";

const box = (content) => `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border-radius:16px;background:#F7F6FF;color:#1B1464">
    ${content}
  </div>`;

async function deliver(message) {
  if (!resend) {
    console.warn("RESEND_API_KEY manquante : email non envoyé ->", message.subject);
    return;
  }
  const { error } = await resend.emails.send({ from: FROM(), ...message });
  if (error) {
    // On log sans casser la requête (connexion, création de tâche...)
    console.error("Erreur Resend :", error.message);
  }
}