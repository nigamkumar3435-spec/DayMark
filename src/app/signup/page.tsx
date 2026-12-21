import { redirect } from "next/navigation";
import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { DaymarkLogo } from "@/components/DaymarkLogo";
import { isGoogleOAuthConfigured } from "@/lib/auth/google";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/today");
  }
  const params = await searchParams;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-12">
      <Link href="/" className="mb-7 flex items-center gap-2.5">
        <DaymarkLogo size={28} />
        <span className="text-lg font-semibold tracking-tight text-ink">
          Daymark
        </span>
      </Link>
      <div className="w-full max-w-md">
        <AuthCard
          defaultMode="register"
          googleEnabled={isGoogleOAuthConfigured()}
          nextPath={params.next ?? "/today"}
          initialErrorCode={params.error}
        />
      </div>
    </div>
  );
}
