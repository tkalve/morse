import type { ReactNode } from "react";
import clsx from "clsx";
import styles from "./Page.module.css";

export function Page({ className, children }: { className?: string; children: ReactNode }) {
  return <main className={clsx(styles.page, className)}>{children}</main>;
}
