import "./globals.css";
import "./signature-theme.css";

export const metadata = {
  title: "EDUVERSE — Ta’limning yangi olami",
  description:
    "O‘quvchilar, o‘qituvchilar va ta’lim muassasalari uchun yagona raqamli platforma.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="uz" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
