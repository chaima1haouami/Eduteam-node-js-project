// Limiteur de requêtes simple (en mémoire, par adresse IP), sans dépendance.
// Exemple : rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: "Trop de tentatives" })
export function rateLimit({ windowMs, max, message = "Trop de requêtes, réessayez plus tard" }) {
  const hits = new Map();

  // Nettoyage périodique des entrées expirées
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    let entry = hits.get(req.ip);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(req.ip, entry);
    }
    entry.count += 1;

    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ message });
    }
    next();
  };
}