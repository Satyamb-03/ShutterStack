/**
 * Page chrome — navigation header + main content area + footer.
 * Used by every authenticated route so the navbar/footer aren't repeated.
 */
import Navigation from './Navigation.jsx';

export default function Layout({ children }) {
  return (
    <div className="min-h-full flex flex-col">
      <Navigation />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-6">{children}</main>
      <footer className="text-center text-xs text-neutral-500 py-4">
        © {new Date().getFullYear()} ShutterStack
      </footer>
    </div>
  );
}
