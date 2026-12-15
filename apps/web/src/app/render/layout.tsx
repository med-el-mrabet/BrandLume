import { fontVariables } from "../fonts";
import "../globals.css";

/**
 * Root layout of the canvas route (consumed by packages/renderer). Not localised: the banner's
 * own `lang`/`dir` live on the banner root, set from the spec.
 */
export default function RenderLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${fontVariables} antialiased`} suppressHydrationWarning>{children}</body>
    </html>
  );
}
