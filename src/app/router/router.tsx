import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router";
import type { RouteObject } from "react-router";
import { RequireSession } from "@/entities/session";
import { routes } from "@/shared/config";
import { AppNotFoundScreen } from "@/widgets/route-error";
import { RouteErrorElement } from "./RouteErrorElement";

const LazyAppShellLayout = lazy(() =>
  import("@/widgets/app-shell").then((m) => ({ default: m.AppShellLayout })),
);

// No spinner, per design.md's motion rule - this only covers the instant the
// shell's own lazy chunk is loading, separate from HealthGate's cold-start UI.
function AppShellLayout() {
  return (
    <Suspense fallback={null}>
      <LazyAppShellLayout />
    </Suspense>
  );
}

const LandingPage = lazy(() => import("@/pages/landing").then((m) => ({ default: m.LandingPage })));
const MethodologyPage = lazy(() =>
  import("@/pages/methodology").then((m) => ({ default: m.MethodologyPage })),
);
const PricingPage = lazy(() => import("@/pages/pricing").then((m) => ({ default: m.PricingPage })));
const SignInPage = lazy(() => import("@/pages/auth").then((m) => ({ default: m.SignInPage })));
const SignUpPage = lazy(() => import("@/pages/auth").then((m) => ({ default: m.SignUpPage })));
const ResetPasswordPage = lazy(() =>
  import("@/pages/auth").then((m) => ({ default: m.ResetPasswordPage })),
);
const AcceptInvitePage = lazy(() =>
  import("@/pages/auth").then((m) => ({ default: m.AcceptInvitePage })),
);
const PrivacyPage = lazy(() => import("@/pages/legal").then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import("@/pages/legal").then((m) => ({ default: m.TermsPage })));
const TryPage = lazy(() => import("@/pages/public-try").then((m) => ({ default: m.TryPage })));
const HomePage = lazy(() => import("@/pages/home").then((m) => ({ default: m.HomePage })));
const ClassifyNewPage = lazy(() =>
  import("@/pages/classify-new").then((m) => ({ default: m.ClassifyNewPage })),
);
const ClassificationDetailPage = lazy(() =>
  import("@/pages/classification-detail").then((m) => ({ default: m.ClassificationDetailPage })),
);
const BatchUploadPage = lazy(() =>
  import("@/pages/batch-upload").then((m) => ({ default: m.BatchUploadPage })),
);
const BatchReviewPage = lazy(() =>
  import("@/pages/batch-review").then((m) => ({ default: m.BatchReviewPage })),
);
const LibraryPage = lazy(() => import("@/pages/library").then((m) => ({ default: m.LibraryPage })));
const LazySettingsLayout = lazy(() =>
  import("@/pages/settings").then((m) => ({ default: m.SettingsLayout })),
);

// Same no-spinner rationale as AppShellLayout above - this only covers the
// settings layout's own lazy chunk load.
function SettingsLayout() {
  return (
    <Suspense fallback={null}>
      <LazySettingsLayout />
    </Suspense>
  );
}

const SettingsGeneralPage = lazy(() =>
  import("@/pages/settings").then((m) => ({ default: m.SettingsGeneralPage })),
);
const SettingsMembersPage = lazy(() =>
  import("@/pages/settings").then((m) => ({ default: m.SettingsMembersPage })),
);
const SettingsRulesPage = lazy(() =>
  import("@/pages/settings").then((m) => ({ default: m.SettingsRulesPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/not-found").then((m) => ({ default: m.NotFoundPage })),
);

// Dev-only: keep the component kit out of the production route tree entirely.
const devOnlyRoutes = import.meta.env.DEV
  ? [
      {
        path: routes.kit,
        lazy: async () => {
          const { KitPage } = await import("@/pages/kit");
          return { Component: KitPage };
        },
      },
    ]
  : [];

// Exported so the route tree can be rendered in a memory router in tests.
export const appRoutes: RouteObject[] = [
  {
    // Root boundary: catches anything the in-shell boundary below does not, including a
    // failure of the shell layout itself.
    errorElement: <RouteErrorElement scope="root" />,
    children: [
      { path: routes.landing, Component: LandingPage },
      { path: routes.methodology, Component: MethodologyPage },
      { path: routes.pricing, Component: PricingPage },
      { path: routes.signIn, Component: SignInPage },
      { path: routes.signUp, Component: SignUpPage },
      { path: routes.resetPassword, Component: ResetPasswordPage },
      { path: routes.acceptInvite, Component: AcceptInvitePage },
      { path: routes.privacy, Component: PrivacyPage },
      { path: routes.terms, Component: TermsPage },
      { path: routes.try, Component: TryPage },
      {
        Component: RequireSession,
        children: [
          {
            Component: AppShellLayout,
            children: [
              {
                // Sits below the layout so a failing page renders in the shell's outlet
                // and the sidebar and topbar stay.
                errorElement: <RouteErrorElement scope="app" />,
                children: [
                  { path: routes.home, Component: HomePage },
                  { path: routes.classifyNew, Component: ClassifyNewPage },
                  { path: "/app/classifications/:id", Component: ClassificationDetailPage },
                  { path: routes.batchUpload, Component: BatchUploadPage },
                  { path: "/app/batches/:id", Component: BatchReviewPage },
                  { path: routes.library, Component: LibraryPage },
                  {
                    Component: SettingsLayout,
                    children: [
                      { path: routes.settingsGeneral, Component: SettingsGeneralPage },
                      { path: routes.settingsMembers, Component: SettingsMembersPage },
                      { path: routes.settingsRules, Component: SettingsRulesPage },
                    ],
                  },
                  // Scoped to /app/*: a bare "*" under this pathless parent would swallow
                  // every unknown URL, public ones included.
                  { path: "/app/*", Component: AppNotFoundScreen },
                ],
              },
            ],
          },
        ],
      },
      ...devOnlyRoutes,
      { path: "*", Component: NotFoundPage },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
