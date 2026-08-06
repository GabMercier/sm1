import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";

const Login = () => {
  const { language } = useLanguage();

  const content = {
    fr: {
      title: "Se connecter",
      createTitle: "Créer un compte",
      warning: "Délais anticipés pour les secrets d'identification postaux",
      warningDesc: "En raison des courriers tournants à Postes Canada, l'envoi des secrets d'identification par voie postale est possible. Cependant, des retards ou interruptions pourraient survenir.",
      warningNote: "Notez que si vous avez en main toutes les preuves d'identité requises, aucun secret d'identification postal ne sera nécessaire pour compléter le processus et valider votre identité en ligne.",
      warningThank: "Merci de votre compréhension.",
      emailLabel: "Adresse courriel ou nom d'utilisateur",
      passwordLabel: "Mot de passe",
      forgotPassword: "Mot de passe oublié?",
      rememberMe: "Se souvenir de moi",
      rememberNote: "(non recommandé sur un ordinateur public)",
      signInButton: "Se connecter",
      quitButton: "Quitter",
      connectTo: "Se connecter pour",
      manageAccount: "Gérer votre compte",
      noAccount: "Vous n'avez pas de compte?",
      createDesc: "Votre compte au Service d'authentification gouvernementale vous permettra d'accéder à plusieurs services en ligne du gouvernement de façon",
      createHighlight: "simple, rapide et sécuritaire",
      createAccountButton: "Créer un compte",
      invalidCredentials: "Identifiants invalides.",
    },
    en: {
      title: "Sign in",
      createTitle: "Create an account",
      warning: "Expected delays for postal identification secrets",
      warningDesc: "Due to rotating mail at Canada Post, sending identification secrets by mail is possible. However, delays or interruptions may occur.",
      warningNote: "Note that if you have all the required proof of identity in hand, no postal identification secret will be required to complete the process and validate your identity online.",
      warningThank: "Thank you for your understanding.",
      emailLabel: "Email address or username",
      passwordLabel: "Password",
      forgotPassword: "Forgot password?",
      rememberMe: "Remember me",
      rememberNote: "(not recommended on a public computer)",
      signInButton: "Sign in",
      quitButton: "Quit",
      connectTo: "Connect to",
      manageAccount: "Manage your account",
      noAccount: "Don't have an account?",
      createDesc: "Your Government Authentication Service account will allow you to access multiple government online services in a",
      createHighlight: "simple, fast and secure",
      createAccountButton: "Create an account",
      invalidCredentials: "Invalid credentials.",
    },
  };

  const t = content[language];

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-8">
            {/* Sign In Section */}
            <div className="bg-card rounded-lg p-8 border border-border">
              <h1 className="text-3xl font-bold mb-6 border-b-4 border-primary pb-2 inline-block">
                {t.title}
              </h1>

              <div className="space-y-6">
                <p className="text-foreground">
                  {language === "fr"
                    ? "Pour accéder à votre compte, veuillez vous connecter via le portail sécurisé."
                    : "To access your account, please sign in through the secure portal."}
                </p>

                <Button
                  className="w-full"
                  size="lg"
                  onClick={() => window.location.href = `/${language === 'fr' ? 'fr-FR' : 'en-US'}/SignIn?ReturnUrl=%2F`}
                >
                  {t.signInButton}
                </Button>

                <div className="pt-4 border-t border-border space-y-3">
                  <a
                    href="/Account/Login/ForgotPassword"
                    className="text-sm text-primary hover:underline block text-center"
                  >
                    {t.forgotPassword}
                  </a>
                  <p className="text-sm text-muted-foreground text-center">
                    {t.connectTo}{" "}
                    <a href={`/${language === 'fr' ? 'fr-FR' : 'en-US'}/SignIn?ReturnUrl=%2F`} className="text-primary hover:underline">
                      {t.manageAccount}
                    </a>
                  </p>
                </div>
              </div>
            </div>

            {/* Create Account Section */}
            <div className="bg-card rounded-lg p-8 border border-border">
              <h2 className="text-3xl font-bold mb-6 border-b-4 border-primary pb-2 inline-block">
                {t.createTitle}
              </h2>
              
              <div className="space-y-4">
                <p className="text-muted-foreground">{t.noAccount}</p>
                <p className="text-foreground">
                  {t.createDesc}{" "}
                  <span className="font-medium">{t.createHighlight}</span>.
                </p>
                <Button asChild className="w-full md:w-auto">
                  <Link to="/create-account">{t.createAccountButton}</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Login;
