import { useState } from "react";
import { Link } from "@tanstack/react-router";
import Logo from "./Logo";
import styles from "./Header.module.css";

interface HeaderProps {
  title: string;
  /** On the home page the logo is not a link and does not morph into a back arrow. */
  home?: boolean;
  children?: React.ReactNode;
}

const Header = ({ title, home = false, children }: HeaderProps) => {
  const [active, setActive] = useState(false);
  return (
    <header className={styles.header}>
      {home ? (
        <Logo />
      ) : (
        <Link
          to="/"
          className={styles.home}
          onPointerEnter={() => setActive(true)}
          onPointerLeave={() => setActive(false)}
          onFocus={() => setActive(true)}
          onBlur={() => setActive(false)}
        >
          <Logo arrow={active} />
        </Link>
      )}
      <h1>{title}</h1>
      {children && <div className={styles.children}>{children}</div>}
    </header>
  );
};

export default Header;
