import './globals.css';
import '@fontsource/inter-tight/200.css';
import '@fontsource/inter-tight/300.css';
import '@fontsource/inter-tight/400.css';

export const metadata = { title: 'Note to Self', robots: { index: false, follow: false } };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
