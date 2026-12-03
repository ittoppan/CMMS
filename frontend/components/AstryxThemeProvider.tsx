"use client";

import { Theme } from "@astryxdesign/core/theme";
import { toppanTheme } from "../themes/toppan";
import "../themes/toppan.css";

export default function AstryxThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Theme theme={toppanTheme}>{children}</Theme>;
}
