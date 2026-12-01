import RequireArea from "../RequireArea";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireArea areas={["sales", "finance"]}>{children}</RequireArea>;
}
