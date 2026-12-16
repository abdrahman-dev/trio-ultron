import { Outlet } from "react-router-dom";
import { PRODUCT_NAME } from "../../lib/product";

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-brand"
      >
        Skip to content
      </a>
      <header className="border-b border-edge bg-surface">
        <div className="mx-auto flex min-h-16 w-full max-w-[1280px] items-center px-6">
          <span className="font-heading text-xl font-bold text-brand">{PRODUCT_NAME}</span>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-edge bg-surface">
        <div className="mx-auto w-full max-w-[1280px] px-6 py-6 text-sm text-muted">
          {PRODUCT_NAME} footer placeholder
        </div>
      </footer>
    </div>
  );
}
