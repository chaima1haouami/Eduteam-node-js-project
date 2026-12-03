import bcrypt from "bcrypt";
import User from "../models/User.js";


export async function seedAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return;

  try {
    const email = ADMIN_EMAIL.toLowerCase().trim();
    const existing = await User.findOne({ email });

    if (!existing) {
      await User.create({
        nom: ADMIN_NAME || "Administrateur",
        email,
        password: await bcrypt.hash(ADMIN_PASSWORD, 10),
        role: "admin",
      });
      console.log(`[ADMIN] Compte admin créé : ${email}`);
    } else if (existing.role !== "admin") {
      existing.role = "admin";
      await existing.save();
      console.log(`[ADMIN] ${email} promu administrateur`);
    }
  } catch (err) {
    console.error("[ADMIN] Impossible de créer le compte admin :", err.message);
  }
}