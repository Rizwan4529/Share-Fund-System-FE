import { Link, Navigate, Outlet } from "react-router-dom";

import { GoldButton } from "@/components/common/GoldButton";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { AppPageContainer } from "@/components/member/app";
import { useAuth } from "@/context/AuthContext";
import { AppShellLayout } from "@/layouts/AppShellLayout";
import { homePathForRole, isAdminUser } from "@/lib/auth/roles";
import { ASSETS } from "@/utils/assets";
import { ROUTES } from "@/utils/constants";

/** Header-only shell for visitors browsing Success Centers before signing up. */
function PublicShellLayout() {
  return (
    <div className="min-h-svh bg-app-canvas">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 lg:px-9">
        <Link to={ROUTES.SUCCESS_CENTERS} aria-label="Success Centers">
          <img src={ASSETS.logo} alt="SFS" className="h-8 w-auto" />
        </Link>
        <div className="flex items-center gap-2">
          <GoldButton variant="ghost-outline" asChild>
            <Link to={ROUTES.LOGIN}>Log in</Link>
          </GoldButton>
          <GoldButton asChild>
            <Link to={ROUTES.SIGNUP}>Create account</Link>
          </GoldButton>
        </div>
      </header>
      <main className="px-4 py-4 lg:px-9 lg:py-6">
        <AppPageContainer>
          <Outlet />
        </AppPageContainer>
      </main>
    </div>
  );
}

/**
 * Success Center browsing is free and open before registration (brief: the
 * pre-app flow browses Success Centers, then registers). Visitors get a public
 * shell; signed-in participants keep the app shell and their selections.
 */
export function BrowseShell() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (!user) return <PublicShellLayout />;
  if (isAdminUser(user.role)) return <Navigate to={homePathForRole(user.role)} replace />;
  if (!user.verified) return <Navigate to={ROUTES.VERIFY} replace />;
  return <AppShellLayout />;
}
