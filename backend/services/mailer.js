import nodemailer from "nodemailer";

let transporterPromise;

// Si SMTP_HOST / SMTP_USER / SMTP_PASS sont dans le .env, on envoie de vrais emails.
// Sinon, mode démo : compte de test Ethereal, aucun email n'est réellement livré
// et l'adresse d'aperçu s'affiche dans le terminal du backend.
function getTransporter() {
  if (!transporterPromise) {
    transporterPromise = (async () => {
      const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

      if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
        return {
          test: false,
          transporter: nodemailer.createTransport({
            host: SMTP_HOST,
            port: Number(SMTP_PORT) || 587,
            secure: SMTP_PORT === "465",
            auth: { user: SMTP_USER, pass: SMTP_PASS },
            // Développement local uniquement : SMTP_ALLOW_SELF_SIGNED=true accepte
            // le certificat d'un antivirus / proxy qui intercepte les connexions SMTP
            tls: { rejectUnauthorized: process.env.SMTP_ALLOW_SELF_SIGNED !== "true" },
          }),
        };
      }

      const account = await nodemailer.createTestAccount();
      return {
        test: true,
        transporter: nodemailer.createTransport({
          host: account.smtp.host,
          port: account.smtp.port,
          secure: account.smtp.secure,
          auth: { user: account.user, pass: account.pass },
        }),
      };
    })();
  }
  return transporterPromise;
}

const escapeHtml = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const FROM = () => process.env.MAIL_FROM || '"Eduteam" <no-reply@eduteam.local>';

const box = (content) => `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border-radius:16px;background:#F7F6FF;color:#1B1464">
    ${content}
  </div>`;

async function deliver(message) {
  const { transporter, test } = await getTransporter();
  const info = await transporter.sendMail({ from: FROM(), ...message });
  if (test) {
    console.log("Email de démo, aperçu :", nodemailer.getTestMessageUrl(info));
  }
}

export async function sendLoginEmail(user) {
  const date = new Date().toLocaleString("fr-FR", {
    dateStyle: "full",
    timeStyle: "short",
  });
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

const ROLE_LABELS = {
  etudiant: "Étudiant",
  encadrant: "Encadrant",
  admin: "Administrateur",
};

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
      <p style="color:#94a3b8;font-size:12px">Ce message est automatique, merci de ne pas y répondre.</p>`),
  });
}

const PROJECT_ROLE_LABELS = {
  chef: "Chef de projet",
  membre: "Membre",
  encadrant: "Encadrant",
};

export async function sendProjectInviteEmail({ user, project, inviter, role }) {
  const roleLabel = PROJECT_ROLE_LABELS[role] || role || "Membre";
  const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/projects/${project._id}`;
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
      <p style="margin:24px 0">
        <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Ouvrir le projet</a>
      </p>
      <p style="color:#94a3b8;font-size:12px">Ce message est automatique, merci de ne pas y répondre.</p>`),
  });
}

const PRIORITY_LABELS = { low: "Basse", medium: "Moyenne", high: "Haute" };

export async function sendTaskCreatedEmail({ user, project, task, creator }) {
  const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/projects/${project._id}`;
  const par = creator?.nom ? ` par ${creator.nom}` : "";
  const priorite = PRIORITY_LABELS[task.priority] || task.priority;
  const echeance = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString("fr-FR")
    : "Aucune";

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
      <p style="margin:24px 0">
        <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Ouvrir le projet</a>
      </p>
      <p style="color:#94a3b8;font-size:12px">Ce message est automatique, merci de ne pas y répondre.</p>`),
  });
}

export async function sendTaskAssignedEmail({ user, project, task, assigner }) {
  const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/projects/${project._id}`;
  const par = assigner?.nom ? ` par ${assigner.nom}` : "";
  const priorite = PRIORITY_LABELS[task.priority] || task.priority;
  const echeance = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString("fr-FR")
    : "Aucune";

  await deliver({
    to: user.email,
    subject: `Une tâche vous a été attribuée dans « ${project.titre} »`,
    text: `Bonjour ${user.nom},\n\nLa tâche « ${task.title} » vous a été attribuée${par} dans le projet « ${project.titre} ».\n\nPriorité : ${priorite}\nÉchéance : ${echeance}\n\nOuvrir le projet : ${link}\n\nCe message est automatique, merci de ne pas y répondre.\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>La tâche <strong>${escapeHtml(task.title)}</strong> vous a été attribuée${escapeHtml(par)} dans le projet
        <strong>${escapeHtml(project.titre)}</strong>.</p>
      <p style="color:#475569;font-size:14px">Priorité : ${escapeHtml(priorite)}<br>Échéance : ${escapeHtml(echeance)}</p>
      <p style="margin:24px 0">
        <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Ouvrir le projet</a>
      </p>
      <p style="color:#94a3b8;font-size:12px">Ce message est automatique, merci de ne pas y répondre.</p>`),
  });
}

export async function sendNewMessageEmail({ user, project, sender }) {
  const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/projects/${project._id}`;

  await deliver({
    to: user.email,
    subject: "Vous avez un nouveau message",
    text: `Bonjour ,\n\nVous avez un nouveau message de ${sender.nom} dans le projet « ${project.titre} ».\n\nOuvrir la discussion : ${link}\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour,</h2>
      <p>Vous avez un <strong>nouveau message</strong> de
        <strong>${escapeHtml(sender.nom)}</strong> dans le projet
        <strong>${escapeHtml(project.titre)}</strong>.</p>
      <p style="margin:24px 0">
        <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Ouvrir la discussion</a>
      </p>`),
  });
}
// Alerte envoyée aux administrateurs (nouvelle demande à traiter)
export async function sendAdminAlertEmail({ user, titre, message }) {
  const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/admin/users`;
  await deliver({
    to: user.email,
    subject: `Eduteam : ${titre}`,
    text: `Bonjour ${user.nom},\n\n${message}\n\nOuvrir la gestion des utilisateurs : ${link}\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">${escapeHtml(titre)}</h2>
      <p>${escapeHtml(message)}</p>
      <p style="margin:24px 0">
        <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Traiter la demande</a>
      </p>`),
  });
}

// Réponse de l'admin à une demande de rôle d'encadrant
export async function sendSupervisorDecisionEmail({ user, accepted }) {
  const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/login`;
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
      <p style="margin:24px 0">
        <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Se connecter</a>
      </p>
      <p style="color:#94a3b8;font-size:12px">Ce message est automatique, merci de ne pas y répondre.</p>`),
  });
}

// Mot de passe temporaire généré par l'administrateur
export async function sendTempPasswordEmail({ user, tempPassword }) {
  const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/login`;
  await deliver({
    to: user.email,
    subject: "Votre mot de passe Eduteam a été réinitialisé",
    text: `Bonjour ${user.nom},\n\nL'administrateur a réinitialisé votre mot de passe.\n\nMot de passe temporaire : ${tempPassword}\n\nConnectez-vous avec ce mot de passe : il vous sera demandé d'en choisir un nouveau.\n\n${link}\n\nL'équipe Eduteam`,
    html: box(`
      <h2 style="margin:0 0 12px">Bonjour ${escapeHtml(user.nom)},</h2>
      <p>L'administrateur a réinitialisé votre mot de passe.</p>
      <p style="background:#fff;border-radius:12px;padding:12px 16px;font-family:monospace;font-size:18px;letter-spacing:1px">${escapeHtml(tempPassword)}</p>
      <p style="color:#475569">Connectez-vous avec ce mot de passe temporaire : il vous sera demandé d'en choisir un nouveau.</p>
      <p style="margin:24px 0">
        <a href="${link}" style="background:#1B1464;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Se connecter</a>
      </p>`),
  });
}