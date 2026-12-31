import type { ButtonHTMLAttributes } from "react";
import clsx from "clsx";
import styles from "./Button.module.css";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "danger";
}

export function Button({ variant, className, ...props }: Props) {
  return (
    <button className={clsx(styles.button, variant && styles[variant], className)} {...props} />
  );
}
