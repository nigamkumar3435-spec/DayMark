import { redirect } from "next/navigation";
import { LandingView } from "@/components/LandingView";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/today");
  }
  return (
    <LandingView
      isAuthenticated={false}
      googleEnabled={isGoogleOAuthConfigured()}
    />
  );
}
