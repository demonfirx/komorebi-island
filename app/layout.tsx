import "@fontsource-variable/nunito/index.css";
import "./style.css";
export const metadata = {
  icons: {
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><text y="26" font-size="26">🌸</text></svg>',
  },
  title: "Komorebi Island",
  description:
    "Plant cherry trees, build a shrine and watch the seasons turn on a little pixel island.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
