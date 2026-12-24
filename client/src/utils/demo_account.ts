/** Demo accounts use disposable Firebase emails that cannot receive mail. */

export function isDemoEmail(email: string | null | undefined): boolean {
  return Boolean(email && /^demo-[^@]+@example\.org$/i.test(email));
}

export function needsEmailVerification(user: {
  email: string | null;
  emailVerified: boolean;
} | null): boolean {
  if (!user || user.emailVerified || isDemoEmail(user.email)) return false;
  return true;
}

export function newDemoCredentials(): { email: string; password: string } {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return {
    email: `demo-${id}@example.org`,
    password: `${id.replace(/-/g, "")}Aa1!`,
  };
}
