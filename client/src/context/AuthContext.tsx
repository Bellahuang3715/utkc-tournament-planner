import React, { createContext, useContext, useEffect, useState } from "react";
import { showNotification } from '@mantine/notifications';
import { IconCheck } from '@tabler/icons-react';
import { NextRouter } from 'next/router';

import type { User } from "firebase/auth";
import { showErrorNotification } from "../components/utils/error_notification";
import { UserInterface } from "../interfaces/user";
import { Translator } from '../components/utils/types';

async function loadFirebaseAuth() {
  const { auth } = await import("../services/firebase");
  if (!auth) {
    throw new Error("Firebase Auth is not configured");
  }
  return auth;
}

// AuthContext type
interface AuthContextType {
  user: User | null;
  loading: boolean;
  hasPasswordProvider: boolean;
  registerUser: (email: string, password: string, name: string) => Promise<User>;
  loginWithEmailAndPassword: (email: string, password: string) => Promise<User>;
  loginWithGoogle: () => Promise<User>;
  updateUserPassword: (password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  deleteCurrentUser: () => Promise<void>;
  getUser: () => UserInterface | null;
  logout: (t: Translator, router: NextRouter) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider component
export const AuthProvider: React.FC<{
  children: React.ReactNode;
  waitForAuth?: boolean;
}> = ({ children, waitForAuth = true }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!waitForAuth) {
      // Guest pages (participant site, marketing) must not initialize Firebase.
      setLoading(false);
      return;
    }

    let unsubscribe = () => {};
    let cancelled = false;
    void (async () => {
      const { auth } = await import("../services/firebase");
      if (cancelled) return;
      if (!auth) {
        setLoading(false);
        return;
      }
      const { onAuthStateChanged } = await import("firebase/auth");
      if (cancelled) return;
      unsubscribe = onAuthStateChanged(auth, (currentUser) => {
        setUser(currentUser);
        setLoading(false);
      });
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [waitForAuth]);

  // Register user
  const registerUser = async (email: string, password: string, name: string) => {
    try {
      const { createUserWithEmailAndPassword, updateProfile } = await import("firebase/auth");
      const userCredential = await createUserWithEmailAndPassword(await loadFirebaseAuth(), email, password);
      const userDetails = userCredential.user;

      // Update display name
      await updateProfile(userDetails, { displayName: name });

      // Update local state
      setUser(userDetails);

      return userDetails; // Return user details
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Registration failed";
      throw new Error(message);
    }
  };

  // Get user details as UserInterface
  const getUser = (): UserInterface | null => {
    if (!user) return null;

    return {
      id: user.uid ? parseInt(user.uid) : 0, // Mock ID (Firebase UID is a string)
      created: user.metadata.creationTime || "",
      name: user.displayName || "",
      email: user.email || "",
      account_type: "REGULAR",
      phone: null,
      organization: null,
      title: null,
      city: null,
      country: null,
      bio: null,
    };
  };

  // Login user with email and password
  const loginWithEmailAndPassword = async (email: string, password: string) => {
    try {
      const { signInWithEmailAndPassword } = await import("firebase/auth");
      const userCredential = await signInWithEmailAndPassword(
        await loadFirebaseAuth(),
        email,
        password,
      );
      const userDetails = userCredential.user;
      setUser(userDetails);
      return userDetails;
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Login failed";
      throw new Error(message);
    }
  };

  // Login user with Google authentication
  const loginWithGoogle = async () => {
    try {
      const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(await loadFirebaseAuth(), provider);
      const userDetails = result.user;
      setUser(userDetails);
      return userDetails;
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Google login failed";
      throw new Error(message);
    }
  };

  const hasPasswordProvider =
    user?.providerData.some((provider) => provider.providerId === "password") ??
    false;

  // Update Firebase password (email/password accounts only)
  const updateUserPassword = async (password: string) => {
    if (!user) {
      throw new Error("Not authenticated");
    }
    if (!user.providerData.some((provider) => provider.providerId === "password")) {
      throw new Error("Password updates are only available for email accounts");
    }
    const { updatePassword } = await import("firebase/auth");
    await updatePassword(user, password);
  };

  const sendPasswordReset = async (email: string) => {
    const { sendPasswordResetEmail } = await import("firebase/auth");
    await sendPasswordResetEmail(await loadFirebaseAuth(), email, {
      url: `${window.location.origin}/login`,
    });
  };

  const sendVerificationEmail = async () => {
    const authInstance = await loadFirebaseAuth();
    const current = authInstance.currentUser;
    if (!current) {
      throw new Error("Not authenticated");
    }
    const { sendEmailVerification } = await import("firebase/auth");
    await sendEmailVerification(current, {
      url: `${window.location.origin}/tournaments`,
    });
  };

  const refreshUser = async () => {
    const authInstance = await loadFirebaseAuth();
    const current = authInstance.currentUser;
    if (!current) {
      setUser(null);
      return null;
    }
    await current.reload();
    const refreshed = authInstance.currentUser;
    setUser(refreshed);
    return refreshed;
  };

  const deleteCurrentUser = async () => {
    const authInstance = await loadFirebaseAuth();
    const current = authInstance.currentUser;
    if (!current) return;
    await current.delete();
    setUser(null);
  };

  // Logout user with notification and redirect
  const logout = async (t: Translator, router: NextRouter) => {
    try {
      const { signOut } = await import("firebase/auth");
      await signOut(await loadFirebaseAuth());
      setUser(null); // Clear user state on logout

      // Show success notification
      showNotification({
        color: 'green',
        title: t('logout_success_title'),
        icon: <IconCheck />,
        message: '',
        autoClose: 10000, // Close after 10 seconds
      });

      // Redirect to login page
      await router.push('/login');
    } catch {
      showErrorNotification(t("logout_error_message", "Could not log out. Please try again."));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        hasPasswordProvider,
        registerUser,
        getUser,
        loginWithEmailAndPassword,
        loginWithGoogle,
        updateUserPassword,
        sendPasswordReset,
        sendVerificationEmail,
        refreshUser,
        deleteCurrentUser,
        logout,
      }}
    >
      {(!waitForAuth || !loading) && children}
    </AuthContext.Provider>
  );
};

// Custom hook for using auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
