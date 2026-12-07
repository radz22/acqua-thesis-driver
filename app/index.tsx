import { useEffect } from "react";
import { useRouter } from "expo-router";
import { useAppSession } from "@/hooks/use-session";
import { BrandLoader } from "@/components/ui/brand-loader";

export default function IndexRedirect() {
  const { isAuthenticated, isLoading, emailVerified, user } = useAppSession();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (isAuthenticated && !emailVerified) {
      router.replace({
        pathname: "/(auth)/verify-email",
        params: {
          email: user?.email ?? "",
          purpose: "email-verification",
        },
      });
      return;
    }

    if (isAuthenticated) {
      router.replace("/(app)");
      return;
    }

    router.replace("/(auth)/login");
  }, [isLoading, isAuthenticated, emailVerified, user?.email, router]);

  return <BrandLoader />;
}
