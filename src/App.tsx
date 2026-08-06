import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import { LanguageProvider } from "@/hooks/use-language";
import { useLastLoginTracker } from "@/hooks/useLastLoginTracker";
import Index from "./pages/Index";
import Login from "./pages/Login";
import CreateAccount from "./pages/CreateAccount";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPasswordVerify from "./pages/ResetPasswordVerify";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import PersonalInformation from "./pages/PersonalInformation";
import CitizenProfile from "./pages/CitizenProfile";
import PreFilter from "./pages/PreFilter";
import CoverageRequest from "./pages/CoverageRequest";
import CoverageConfirmation from "./pages/CoverageConfirmation";
import NotFound from "./pages/NotFound";
import ServiceProviderLookup from "./pages/ServiceProviderLookup";

const queryClient = new QueryClient();

// Wrapper component to force re-mount when query params change
const PersonalInformationWrapper = () => {
  const location = useLocation();
  // Use the full location (including search params) as key to force re-mount
  return <PersonalInformation key={location.pathname + location.search} />;
};

// Inner component that tracks last login
const AppContent = () => {
  useLastLoginTracker();
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        {/* HashRouter enables hash-based routing (#/) required for Power Pages */}
        <HashRouter>
            <AppContent />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/create-account" element={<CreateAccount />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password-verify" element={<ResetPasswordVerify />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/profile" element={<CitizenProfile />} />
              <Route path="/personal-information" element={<PersonalInformationWrapper />} />
              <Route path="/personal-information/:memberId" element={<PersonalInformationWrapper />} />
              <Route path="/pre-filter" element={<PreFilter />} />
              <Route path="/ramq-application" element={<CoverageRequest />} />
              <Route path="/coverage-confirmation" element={<CoverageConfirmation />} />
              <Route path="/service-provider" element={<ServiceProviderLookup />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </HashRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
