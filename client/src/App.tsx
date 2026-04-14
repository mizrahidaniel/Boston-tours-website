import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { applyNoIndexSeo, applySeo } from "@/lib/homeSeo";
import NotFound from "@/pages/NotFound";
import { useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AdminPage from "./pages/AdminPage";
import AboutPage from "./pages/AboutPage";
import AccountPage from "./pages/AccountPage";
import EmbeddedCheckoutPage from "./pages/EmbeddedCheckoutPage";
import Home from "./pages/Home";
import TourPage from "./pages/TourPage";

function AppSeoManager() {
  const [location] = useLocation();

  useEffect(() => {
    if (location === "/cuenta") {
      applyNoIndexSeo(
        "Mi cuenta | Boston Urban Tours",
        "Área privada para gestionar reservas, pagos y solicitudes de cancelación en Boston Urban Tours.",
        "/cuenta",
      );
      return;
    }

    if (location === "/admin" || location.startsWith("/admin/")) {
      applyNoIndexSeo(
        "Administración | Boston Urban Tours",
        "Área de administración privada para gestionar salidas, reservas y operaciones de Boston Urban Tours.",
        location,
      );
      return;
    }

    if (location.startsWith("/pago/")) {
      applyNoIndexSeo(
        "Pago seguro | Boston Urban Tours",
        "Página privada de pago embebido para completar reservas de Boston Urban Tours con Stripe.",
        location,
      );
      return;
    }

    if (location === "/sobre-nosotros" || location === "/about-us") {
      applySeo({
        title: "Sobre nosotros | Boston Urban Tours",
        description:
          "Conoce a Maria Olga, el contacto actual de Boston Urban Tours, y descubre el enfoque del proyecto para ofrecer tours en español en Boston.",
        canonicalPath: "/sobre-nosotros",
      });
      return;
    }

    if (location !== "/" && !location.startsWith("/tour/")) {
      applyNoIndexSeo(
        "Página no encontrada | Boston Urban Tours",
        "La página solicitada no está disponible en Boston Urban Tours.",
        location,
      );
    }
  }, [location]);

  return null;
}

function Router() {
  return (
    <>
      <AppSeoManager />
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/tour/:slug">{params => <TourPage slug={params.slug} />}</Route>
        <Route path="/pago/:bookingReference">{params => <EmbeddedCheckoutPage bookingReference={params.bookingReference} />}</Route>
        <Route path="/sobre-nosotros" component={AboutPage} />
        <Route path="/about-us" component={AboutPage} />
        <Route path="/cuenta" component={AccountPage} />
        <Route path="/admin/:section">{params => <AdminPage section={params.section} />}</Route>
        <Route path="/admin">{() => <AdminPage />}</Route>
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
