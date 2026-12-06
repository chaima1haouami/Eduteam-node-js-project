import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../services/api";

const savedUser = localStorage.getItem("user");

export const login = createAsyncThunk(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    try {
      const { data } = await api.post("/auth/login", credentials);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || "Erreur de connexion");
    }
  }
);

export const register = createAsyncThunk(
  "auth/register",
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post("/auth/register", payload);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || "Erreur d'inscription");
    }
  }
);

// Relit le profil depuis le serveur : rôle à jour (ex. demande d'encadrant acceptée),
// compte désactivé, mot de passe temporaire...
export const refreshMe = createAsyncThunk(
  "auth/refreshMe",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get("/auth/me");
      return data.user;
    } catch (err) {
      return rejectWithValue(err.response?.status || 0);
    }
  }
);

const saveSession = (state, { payload }) => {
  state.loading = false;
  state.error = null;
  state.token = payload.token;
  state.user = payload.user;
  localStorage.setItem("token", payload.token);
  localStorage.setItem("user", JSON.stringify(payload.user));
};

const clearSession = (state) => {
  state.user = null;
  state.token = null;
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: savedUser ? JSON.parse(savedUser) : null,
    token: localStorage.getItem("token"),
    loading: false,
    error: null,
  },
  reducers: {
    logout(state) {
      clearSession(state);
    },
    clearError(state) {
      state.error = null;
    },
    // Met à jour l'utilisateur connecté (profil modifié, mot de passe changé...)
    setUser(state, { payload }) {
      state.user = payload;
      localStorage.setItem("user", JSON.stringify(payload));
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, saveSession)
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, saveSession)
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(refreshMe.fulfilled, (state, { payload }) => {
        state.user = payload;
        localStorage.setItem("user", JSON.stringify(payload));
      })
      .addCase(refreshMe.rejected, (state, { payload }) => {
        // Session invalide ou compte désactivé : on déconnecte
        if (payload === 401 || payload === 403) clearSession(state);
      });
  },
});

export const { logout, clearError, setUser } = authSlice.actions;
export default authSlice.reducer;