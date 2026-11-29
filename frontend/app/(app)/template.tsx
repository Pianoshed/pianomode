import type { ReactNode } from "react";

/** Re-mounts on every navigation inside the app, so each page fades in. Opacity only: no layout change. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return <div className="ks-page">{children}</div>;
}
