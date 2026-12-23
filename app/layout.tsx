export const metadata = { title: "SonixFlow" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body style={{ background: "#0d0b14", color: "#eee", fontFamily: "system-ui", maxWidth: 640, margin: "40px auto", padding: 16 }}>{children}</body></html>);
}
