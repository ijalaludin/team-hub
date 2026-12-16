// Demo sign-in help for the login page: the mock accounts and their shared password (mock/README.md).
// Development only: returns null in any other environment, so it can't leak into a deployed build.
import { listUsers } from "@/server/data/mock";

const DEMO_PASSWORD = "teamhub-demo";

export interface DemoAccounts {
  password: string;
  accounts: { email: string; name: string; role: string }[];
}

export function getDemoAccounts(): DemoAccounts | null {
  if (process.env.NODE_ENV !== "development") return null;
  return {
    password: DEMO_PASSWORD,
    accounts: listUsers()
      .filter((u) => u.isActive)
      .map((u) => ({ email: u.email, name: u.name, role: u.role === "TEAM_LEAD" ? "Team Lead" : "Developer" })),
  };
}
