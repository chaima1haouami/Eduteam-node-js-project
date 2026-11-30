import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:5000/api",
});

// ajoute automatiquement le token à chaque requête
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Mot de passe temporaire (réinitialisé par l'admin) : on renvoie l'utilisateur
// vers son profil pour qu'il choisisse un nouveau mot de passe
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      err.response?.data?.code === "MUST_CHANGE_PASSWORD" &&
      window.location.pathname !== "/profile"
    ) {
      window.location.assign("/profile");
    }
    return Promise.reject(err);
  }
);

export default api;