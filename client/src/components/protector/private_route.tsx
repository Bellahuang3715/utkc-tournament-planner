import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useAuth } from "../../context/AuthContext";
import { hasScorekeeperTokenForPath } from "../../utils/scorekeeper_access";
import { createAxios } from "../../services/adapter";
import { needsEmailVerification } from "../../utils/demo_account";
import FinishSignup from "../auth/finish_signup";
import VerifyEmail from "../auth/verify_email";

/** Organizer gate. Guests may access score pages if they have a scorekeeper token. */
const PrivateRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const router = useRouter();

  const isScorekeeperPath =
    /\/tournaments\/\[id\]\/(scores|schedule|guide)/.test(router.pathname) ||
    (typeof router.asPath === "string" &&
      /\/tournaments\/\d+\/(scores|schedule|guide)(\/|$)/.test(router.asPath));

  const scorekeeperAllowed =
    isScorekeeperPath && hasScorekeeperTokenForPath(router.asPath);

  const [accountGate, setAccountGate] = useState<"checking" | "ready" | "needs_country">(
    "checking",
  );

  useEffect(() => {
    if (!loading && !user && !scorekeeperAllowed) {
      void router.replace("/");
    }
  }, [user, loading, router, scorekeeperAllowed]);

  useEffect(() => {
    if (loading) return;
    if (!user || scorekeeperAllowed) {
      setAccountGate("ready");
      return;
    }

    let cancelled = false;
    setAccountGate("checking");
    (async () => {
      try {
        const axiosInstance = await createAxios();
        await axiosInstance.get("users/me");
        if (!cancelled) setAccountGate("ready");
      } catch (error: any) {
        const detail = error?.response?.data?.detail;
        if (!cancelled) {
          setAccountGate(detail === "User not found" ? "needs_country" : "ready");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, loading, scorekeeperAllowed]);

  if (loading) {
    return null;
  }

  if (!user && !scorekeeperAllowed) {
    return null;
  }

  if (user && !scorekeeperAllowed && needsEmailVerification(user)) {
    return <VerifyEmail />;
  }

  if (user && !scorekeeperAllowed && accountGate === "checking") {
    return null;
  }

  if (accountGate === "needs_country") {
    return <FinishSignup onComplete={() => setAccountGate("ready")} />;
  }

  return <>{children}</>;
};

export default PrivateRoute;
