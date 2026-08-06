import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  ScanLine,
  Mail,
  CreditCard,
  Loader2,
  LogOut,
  Camera
} from "lucide-react";
import { TenantSelector } from "@/components/service-provider/TenantSelector";
import { LookupResults } from "@/components/service-provider/LookupResults";
import { QRScanner } from "@/components/service-provider/QRScanner";
import { CardScanner } from "@/components/service-provider/CardScanner";
import { serviceProviderLookupService } from "@/services/serviceProviderLookupService";
import { DEMO_TENANTS, type UISearchType, type SearchType, type ServiceProviderLookupResponse } from "@/types/serviceProviderLookup";

// Helper to map UI search types to API search types
const mapToApiSearchType = (uiType: UISearchType): SearchType => {
  return uiType === 'email' ? 'email' : 'nam';
};

const content = {
  fr: {
    pageTitle: "Verification de couverture RAMQ",
    pageSubtitle: "Portail pour fournisseurs de soins de sante",
    searchByEmail: "Courriel",
    searchByCard: "No de carte",
    scanQRCode: "Code QR",
    scanCard: "Scanner carte",
    emailLabel: "Adresse courriel du citoyen",
    emailPlaceholder: "exemple@courriel.com",
    cardLabel: "Numero de carte RAMQ",
    cardPlaceholder: "ABCD12345678",
    cardHint: "Format: 4 lettres + 8 chiffres",
    searchButton: "Rechercher",
    searching: "Recherche en cours...",
    scanQR: "Scanner un code QR",
    scanCardButton: "Scanner une carte",
  },
  en: {
    pageTitle: "RAMQ Coverage Verification",
    pageSubtitle: "Portal for healthcare providers",
    searchByEmail: "Email",
    searchByCard: "Card #",
    scanQRCode: "QR Code",
    scanCard: "Scan Card",
    emailLabel: "Citizen email address",
    emailPlaceholder: "example@email.com",
    cardLabel: "RAMQ card number",
    cardPlaceholder: "ABCD12345678",
    cardHint: "Format: 4 letters + 8 digits",
    searchButton: "Search",
    searching: "Searching...",
    scanQR: "Scan a QR code",
    scanCardButton: "Scan a card",
  },
};

const ServiceProviderLookup = () => {
  const { language } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [searchType, setSearchType] = useState<UISearchType>('email');
  const [searchValue, setSearchValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<ServiceProviderLookupResponse | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [showCardScanner, setShowCardScanner] = useState(false);

  const t = content[language];

  // Read tenant from URL on mount
  useEffect(() => {
    const tenantParam = searchParams.get('tenant');
    if (tenantParam && DEMO_TENANTS[tenantParam]) {
      setSelectedTenantId(tenantParam);
    }
  }, [searchParams]);

  const selectedTenant = selectedTenantId ? DEMO_TENANTS[selectedTenantId] : null;

  const handleTenantSelect = (tenantId: string) => {
    setSelectedTenantId(tenantId);
    setSearchParams({ tenant: tenantId });
  };

  const handleChangeTenant = () => {
    setSelectedTenantId(null);
    setSearchParams({});
    setResults(null);
  };

  const handleSearch = async () => {
    if (!searchValue.trim()) return;

    setIsLoading(true);
    setResults(null);

    try {
      // Map UI search type to API search type
      const apiSearchType = mapToApiSearchType(searchType);
      const response = await serviceProviderLookupService.lookup({
        searchType: apiSearchType,
        searchValue: apiSearchType === 'nam' ? searchValue.toUpperCase() : searchValue,
      });
      setResults(response);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQRScan = (decodedValue: string) => {
    setShowScanner(false);
    // Assume QR contains card number
    setSearchType('cardNumber');
    setSearchValue(decodedValue.toUpperCase());
    // Auto-search after scan
    setTimeout(() => {
      handleSearch();
    }, 100);
  };

  const handleCardScan = (extractedNAM: string) => {
    setShowCardScanner(false);
    // NAM extracted from card via OCR
    setSearchType('cardNumber');
    setSearchValue(extractedNAM.toUpperCase());
    // Auto-search after scan
    setTimeout(() => {
      handleSearch();
    }, 100);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && searchValue.trim()) {
      handleSearch();
    }
  };

  // Show tenant selector if no tenant selected
  if (!selectedTenant) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header
          customTitle={{
            fr: "Portail Fournisseur RAMQ",
            en: "RAMQ Provider Portal"
          }}
        />
        <main className="flex-1 container mx-auto px-4 py-8">
          <TenantSelector language={language} onSelect={handleTenantSelect} />
        </main>
        <Footer />
      </div>
    );
  }

  // Main search interface
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header
        customTitle={{
          fr: `Regie de l'assurance maladie - ${selectedTenant.name.fr}`,
          en: `Health Insurance Board - ${selectedTenant.name.en}`
        }}
      />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Back button - icon only */}
          <div className="flex justify-start">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleChangeTenant}
              className="text-muted-foreground hover:text-foreground"
              title={language === 'fr' ? 'Retour' : 'Back'}
            >
              <LogOut className="w-5 h-5" />
            </Button>
          </div>

          {/* Page Header */}
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold">{t.pageTitle}</h1>
            <p className="text-muted-foreground">{t.pageSubtitle}</p>
          </div>

          {/* Search Form Card */}
          <Card className="p-6">
            <Tabs
              value={searchType}
              onValueChange={(v) => {
                setSearchType(v as UISearchType);
                setSearchValue('');
                setResults(null);
              }}
            >
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="email" className="gap-2">
                  <Mail className="w-4 h-4" />
                  {t.searchByEmail}
                </TabsTrigger>
                <TabsTrigger value="cardNumber" className="gap-2">
                  <CreditCard className="w-4 h-4" />
                  {t.searchByCard}
                </TabsTrigger>
                <TabsTrigger value="qrCode" className="gap-2">
                  <ScanLine className="w-4 h-4" />
                  {t.scanQRCode}
                </TabsTrigger>
                <TabsTrigger value="cardScan" className="gap-2">
                  <Camera className="w-4 h-4" />
                  {t.scanCard}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="email" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="email">{t.emailLabel}</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder={t.emailPlaceholder}
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isLoading}
                  />
                </div>
              </TabsContent>

              <TabsContent value="cardNumber" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="cardNumber">{t.cardLabel}</Label>
                  <Input
                    id="cardNumber"
                    placeholder={t.cardPlaceholder}
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value.toUpperCase())}
                    onKeyDown={handleKeyDown}
                    maxLength={12}
                    disabled={isLoading}
                    className="font-mono"
                  />
                  <p className="text-xs text-muted-foreground">{t.cardHint}</p>
                </div>
              </TabsContent>

              <TabsContent value="qrCode" className="space-y-4 mt-4">
                {showScanner ? (
                  <QRScanner
                    onScan={handleQRScan}
                    onClose={() => setShowScanner(false)}
                    language={language}
                  />
                ) : (
                  <Button
                    onClick={() => setShowScanner(true)}
                    className="w-full h-32"
                    variant="outline"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <ScanLine className="w-8 h-8" />
                      <span>{t.scanQR}</span>
                    </div>
                  </Button>
                )}
              </TabsContent>

              <TabsContent value="cardScan" className="space-y-4 mt-4">
                {showCardScanner ? (
                  <CardScanner
                    onScan={handleCardScan}
                    onClose={() => setShowCardScanner(false)}
                    language={language}
                  />
                ) : (
                  <Button
                    onClick={() => setShowCardScanner(true)}
                    className="w-full h-32"
                    variant="outline"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <Camera className="w-8 h-8" />
                      <span>{t.scanCardButton}</span>
                    </div>
                  </Button>
                )}
              </TabsContent>
            </Tabs>

            {/* Search button - hidden when scanners are shown */}
            {!((searchType === 'qrCode' && showScanner) || (searchType === 'cardScan' && showCardScanner)) && (
              <Button
                onClick={handleSearch}
                disabled={isLoading || !searchValue.trim()}
                className="w-full mt-4"
                size="lg"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {t.searching}
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" />
                    {t.searchButton}
                  </>
                )}
              </Button>
            )}
          </Card>

          {/* Results Display */}
          {results && (
            <LookupResults
              results={results}
              language={language}
              tenant={selectedTenant}
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ServiceProviderLookup;
