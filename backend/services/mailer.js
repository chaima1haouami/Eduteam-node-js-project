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

const CLIENT = () => process.env.CLIENT_URL || "http://localhost:5173";

const button = (link, label) => `
  <p style="margin:24px 0">
    <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">${label}</a>
  </p>`;

const AUTO = `<p style="color:#94a3b8;font-size:12px">Ce message est automatique, merci de ne pas y répondre.</p>`;

async function deliver(message) {
  console.log("Envoi email à", message.to, "-", message.subject);

  if (!resend) {
    console.warn("RESEND_API_KEY manquante : email non envoyé ->", message.subject);
    return;
  }

  try {
    const { data, error } = await resend.emails.send({ from: FROM(), ...message });
    if (error) {
      console.error("Erreur Resend :", error.statusCode ?? "", error.name ?? "", error.message);
      return;
    }
    console.log("Email accepté par Resend, id :", data?.id);
  } catch (err) {
    console.error("Échec réseau Resend :", err.message);
  }
}

export async function sendLoginEmail(user) {
  const date = new Date().toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" });
  await deliver({
    to: user.email,
    subject: "Nouvelle connexion à votre compte Eduteam",
    text: `Bonjour ${user.nom},\n\nVous vous êtes connecté(e) à Eduteam le ${date}.\n\nSi ce n'était pas vous, changez votre mot de passe dès maintenant.`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>Vous vous êtes connecté(e) à <strong>Eduteam</strong> le ${date}.</p>
      <p style="color:#475569">Si ce n'était pas vous, changez votre mot de passe dès maintenant.</p>`),
  });
}

const ROLE_LABELS = { etudiant: "Étudiant", encadrant: "Encadrant", admin: "Administrateur" };

export async function sendRoleChangedEmail({ user, oldRole, newRole }) {
  const ancien = ROLE_LABELS[oldRole] || oldRole;
  const nouveau = ROLE_LABELS[newRole] || newRole;
  await deliver({
    to: user.email,
    subject: "Votre rôle sur Eduteam a changé",
    text: `Bonjour ${user.nom},\n\nVotre rôle est passé de « ${ancien} » à « ${nouveau} ».\n\nDéconnectez-vous puis reconnectez-vous pour voir le changement.\n\nCe message est automatique, merci de ne pas y répondre.\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>Votre rôle sur <strong>Eduteam</strong> est passé de
        <strong>${ancien}</strong> à <strong>${nouveau}</strong>.</p>
      <p style="color:#475569">Déconnectez-vous puis reconnectez-vous pour voir le changement.</p>
      ${AUTO}`),
  });
}

const PROJECT_ROLE_LABELS = { chef: "Chef de projet", membre: "Membre", encadrant: "Encadrant" };

export async function sendProjectInviteEmail({ user, project, inviter, role }) {
  const roleLabel = PROJECT_ROLE_LABELS[role] || role || "Membre";
  const link = `${CLIENT()}/projects/${project._id}`;
  const par = inviter?.nom ? ` par ${inviter.nom}` : "";
  await deliver({
    to: user.email,
    subject: `Vous avez été ajouté(e) au projet « ${project.titre} »`,
    text: `Bonjour ${user.nom},\n\nVous avez été ajouté(e)${par} au projet « ${project.titre} » avec le rôle « ${roleLabel} ».\n\nOuvrir le projet : ${link}\n\nCe message est automatique, merci de ne pas y répondre.\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>Vous avez été ajouté(e)${escapeHtml(par)} au projet
        <strong>${escapeHtml(project.titre)}</strong> avec le rôle
        <strong>${roleLabel}</strong>.</p>
      ${button(link, "Ouvrir le projet")}
      ${AUTO}`),
  });
}

const PRIORITY_LABELS = { low: "Basse", medium: "Moyenne", high: "Haute" };

export async function sendTaskCreatedEmail({ user, project, task, creator }) {
  const link = `${CLIENT()}/projects/${project._id}`;
  const par = creator?.nom ? ` par ${creator.nom}` : "";
  const priorite = PRIORITY_LABELS[task.priority] || task.priority;
  const echeance = task.dueDate ? new Date(task.dueDate).toLocaleDateString("fr-FR") : "Aucune";
  await deliver({
    to: user.email,
    subject: `Nouvelle tâche dans « ${project.titre} » : ${task.title}`,
    text: `Bonjour ${user.nom},\n\nUne nouvelle tâche a été ajoutée${par} au projet « ${project.titre} ».\n\nTitre : ${task.title}\nPriorité : ${priorite}\nÉchéance : ${echeance}\n\nOuvrir le projet : ${link}\n\nCe message est automatique, merci de ne pas y répondre.\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>Une nouvelle tâche a été ajoutée${escapeHtml(par)} au projet
        <strong>${escapeHtml(project.titre)}</strong>.</p>
      <div style="background:#fff;border-radius:12px;padding:12px 16px;margin:16px 0">
        <p style="margin:0 0 6px"><strong>${escapeHtml(task.title)}</strong></p>
        <p style="margin:0;color:#475569;font-size:14px">Priorité : ${escapeHtml(priorite)}<br>Échéance : ${escapeHtml(echeance)}</p>
      </div>
      ${button(link, "Ouvrir le projet")}
      ${AUTO}`),
  });
}

export async function sendTaskAssignedEmail({ user, project, task, assigner }) {
  const link = `${CLIENT()}/projects/${project._id}`;
  const par = assigner?.nom ? ` par ${assigner.nom}` : "";
  const priorite = PRIORITY_LABELS[task.priority] || task.priority;
  const echeance = task.dueDate ? new Date(task.dueDate).toLocaleDateString("fr-FR") : "Aucune";
  await deliver({
    to: user.email,
    subject: `Une tâche vous a été attribuée dans « ${project.titre} »`,
    text: `Bonjour ${user.nom},\n\nLa tâche « ${task.title} » vous a été attribuée${par} dans le projet « ${project.titre} ».\n\nPriorité : ${priorite}\nÉchéance : ${echeance}\n\nOuvrir le projet : ${link}\n\nCe message est automatique, merci de ne pas y répondre.\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>La tâche <strong>${escapeHtml(task.title)}</strong> vous a été attribuée${escapeHtml(par)} dans le projet
        <strong>${escapeHtml(project.titre)}</strong>.</p>
      <p style="color:#475569;font-size:14px">Priorité : ${escapeHtml(priorite)}<br>Échéance : ${escapeHtml(echeance)}</p>
      ${button(link, "Ouvrir le projet")}
      ${AUTO}`),
  });
}

export async function sendNewMessageEmail({ user, project, sender }) {
  const link = `${CLIENT()}/projects/${project._id}`;
  await deliver({
    to: user.email,
    subject: "Vous avez un nouveau message",
    text: `Bonjour,\n\nVous avez un nouveau message de ${sender.nom} dans le projet « ${project.titre} ».\n\nOuvrir la discussion : ${link}\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour,</h2>
      <p>Vous avez un <strong>nouveau message</strong> de
        <strong>${escapeHtml(sender.nom)}</strong> dans le projet
        <strong>${escapeHtml(project.titre)}</strong>.</p>
      ${button(link, "Ouvrir la discussion")}`),
  });
}

// Alerte envoyée aux administrateurs (nouvelle demande à traiter)
export async function sendAdminAlertEmail({ user, titre, message }) {
  const link = `${CLIENT()}/admin/users`;
  await deliver({
    to: user.email,
    subject: `Eduteam : ${titre}`,
    text: `Bonjour ${user.nom},\n\n${message}\n\nOuvrir la gestion des utilisateurs : ${link}\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">${escapeHtml(titre)}</h2>
      <p>${escapeHtml(message)}</p>
      ${button(link, "Traiter la demande")}`),
  });
}

// Réponse de l'admin à une demande de rôle d'encadrant
export async function sendSupervisorDecisionEmail({ user, accepted }) {
  const link = `${CLIENT()}/login`;
  const texte = accepted
    ? "Votre demande a été acceptée : vous êtes maintenant encadrant sur Eduteam."
    : "Votre demande de rôle d'encadrant a été refusée par l'administrateur.";
  await deliver({
    to: user.email,
    subject: accepted ? "Votre demande d'encadrant est acceptée" : "Votre demande d'encadrant est refusée",
    text: `Bonjour ${user.nom},\n\n${texte}\n\nConnexion : ${link}\n\nCe message est automatique, merci de ne pas y répondre.\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>${escapeHtml(texte)}</p>
      ${button(link, "Se connecter")}
      ${AUTO}`),
  });
}

// Mot de passe temporaire généré par l'administrateur
export async function sendTempPasswordEmail({ user, tempPassword }) {
  const link = `${CLIENT()}/login`;
  await deliver({
    to: user.email,
    subject: "Votre mot de passe Eduteam a été réinitialisé",
    text: `Bonjour ${user.nom},\n\nL'administrateur a réinitialisé votre mot de passe.\n\nMot de passe temporaire : ${tempPassword}\n\nConnectez-vous avec ce mot de passe : il vous sera demandé d'en choisir un nouveau.\n\n${link}\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>L'administrateur a réinitialisé votre mot de passe.</p>
      <p style="background:#fff;border-radius:12px;padding:12px 16px;font-family:monospace;font-size:18px;letter-spacing:1px">${escapeHtml(tempPassword)}</p>
      <p style="color:#475569">Connectez-vous avec ce mot de passe temporaire : il vous sera demandé d'en choisir un nouveau.</p>
      ${button(link, "Se connecter")}`),
  });
}