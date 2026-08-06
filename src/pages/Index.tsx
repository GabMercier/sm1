import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";

const Index = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated) {
        // User is logged in, redirect to dashboard
        navigate("/dashboard");
      } else {
        // User is not logged in, redirect to login
        navigate("/login");
      }
    }
  }, [isAuthenticated, isLoading, navigate]);

  return null;
};

export default Index;
