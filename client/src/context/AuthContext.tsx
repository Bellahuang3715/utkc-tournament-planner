import React, { createContext, useContext, useEffect, useState } from "react";
import { showNotification } from '@mantine/notifications';
import { IconCheck } from '@tabler/icons-react';
import { NextRouter } from 'next/router';

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  updatePassword,
  updateProfile,
  User,
  signInWithPopup,
  GoogleAuthProvider
} from "firebase/auth";
import { showErrorNotification } from "../components/utils/error_notification";
import { auth } from "../services/firebase";
import { UserInterface } from "../interfaces/user";
import { Translator } from '../components/utils/types';

function requireAuth() {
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
    if (!auth) {
      // CI / builds without NEXT_PUBLIC_FIREBASE_* — still render the app shell.
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Register user
  const registerUser = async (email: string, password: string, name: string) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(requireAuth(), email, password);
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
    };
  };

  // Login user with email and password
  const loginWithEmailAndPassword = async (email: string, password: string) => {
    try {
      const userCredential = await signInWithEmailAndPassword(
        requireAuth(),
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
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(requireAuth(), provider);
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
    await updatePassword(user, password);
  };

  // Logout user with notification and redirect
  const logout = async (t: Translator, router: NextRouter) => {
    try {
      await signOut(requireAuth());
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
