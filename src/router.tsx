import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import { Home } from "./pages/Home";
import { Trainer } from "./pages/Trainer";
import { ProgressPage } from "./pages/ProgressPage";
import type { Mode } from "./progress";

const root = createRootRoute({ component: () => <Outlet /> });

const index = createRoute({ getParentRoute: () => root, path: "/", component: Home });

const train = createRoute({
  getParentRoute: () => root,
  path: "/train/$mode",
  beforeLoad: ({ params }) => {
    if (!["decode", "encode", "listen"].includes(params.mode)) throw redirect({ to: "/" });
  },
  component: function TrainRoute() {
    const { mode } = train.useParams();
    return <Trainer key={mode} mode={mode as Mode} />;
  },
});

const progress = createRoute({
  getParentRoute: () => root,
  path: "/progress",
  component: ProgressPage,
});

const routeTree = root.addChildren([index, train, progress]);

export const router = createRouter({ routeTree, defaultPreload: "intent" });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
