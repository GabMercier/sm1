import { useState, useEffect } from "react";
import { useLanguage } from "@/hooks/use-language";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info, Lock } from "lucide-react";
import { parsePhoneNumber, isValidPhoneNumber, CountryCode } from "libphonenumber-js";

interface Country {
  code: CountryCode;
  name: string;
  nameFr: string;
  dialCode: string;
  flag: string;
  format: string;
}

const countries: Country[] = [
  { code: "CA" as CountryCode, name: "Canada", nameFr: "Canada", dialCode: "+1", flag: "🇨🇦", format: "(###) ###-####" },
  { code: "US" as CountryCode, name: "United States", nameFr: "États-Unis", dialCode: "+1", flag: "🇺🇸", format: "(###) ###-####" },
  { code: "FR" as CountryCode, name: "France", nameFr: "France", dialCode: "+33", flag: "🇫🇷", format: "## ## ## ## ##" },
  { code: "DZ" as CountryCode, name: "Algeria", nameFr: "Algérie", dialCode: "+213", flag: "🇩🇿", format: "### ## ## ##" },
  { code: "MA" as CountryCode, name: "Morocco", nameFr: "Maroc", dialCode: "+212", flag: "🇲🇦", format: "####-######" },
  { code: "TN" as CountryCode, name: "Tunisia", nameFr: "Tunisie", dialCode: "+216", flag: "🇹🇳", format: "## ### ###" },
  { code: "GB" as CountryCode, name: "United Kingdom", nameFr: "Royaume-Uni", dialCode: "+44", flag: "🇬🇧", format: "#### ######" },
  { code: "ES" as CountryCode, name: "Spain", nameFr: "Espagne", dialCode: "+34", flag: "🇪🇸", format: "### ## ## ##" },
  { code: "IT" as CountryCode, name: "Italy", nameFr: "Italie", dialCode: "+39", flag: "🇮🇹", format: "### ### ####" },
  { code: "DE" as CountryCode, name: "Germany", nameFr: "Allemagne", dialCode: "+49", flag: "🇩🇪", format: "### #######" },
  { code: "BE" as CountryCode, name: "Belgium", nameFr: "Belgique", dialCode: "+32", flag: "🇧🇪", format: "### ## ## ##" },
  { code: "CH" as CountryCode, name: "Switzerland", nameFr: "Suisse", dialCode: "+41", flag: "🇨🇭", format: "## ### ## ##" },
  { code: "MX" as CountryCode, name: "Mexico", nameFr: "Mexique", dialCode: "+52", flag: "🇲🇽", format: "### ### ####" },
  { code: "BR" as CountryCode, name: "Brazil", nameFr: "Brésil", dialCode: "+55", flag: "🇧🇷", format: "(##) #####-####" },
  { code: "AR" as CountryCode, name: "Argentina", nameFr: "Argentine", dialCode: "+54", flag: "🇦🇷", format: "### ###-####" },
  { code: "CL" as CountryCode, name: "Chile", nameFr: "Chili", dialCode: "+56", flag: "🇨🇱", format: "# #### ####" },
  { code: "CO" as CountryCode, name: "Colombia", nameFr: "Colombie", dialCode: "+57", flag: "🇨🇴", format: "### ### ####" },
  { code: "IN" as CountryCode, name: "India", nameFr: "Inde", dialCode: "+91", flag: "🇮🇳", format: "##### #####" },
  { code: "PK" as CountryCode, name: "Pakistan", nameFr: "Pakistan", dialCode: "+92", flag: "🇵🇰", format: "### #######" },
  { code: "CN" as CountryCode, name: "China", nameFr: "Chine", dialCode: "+86", flag: "🇨🇳", format: "### #### ####" },
  { code: "JP" as CountryCode, name: "Japan", nameFr: "Japon", dialCode: "+81", flag: "🇯🇵", format: "##-####-####" },
  { code: "KR" as CountryCode, name: "South Korea", nameFr: "Corée du Sud", dialCode: "+82", flag: "🇰🇷", format: "##-####-####" },
  { code: "VN" as CountryCode, name: "Vietnam", nameFr: "Viêt Nam", dialCode: "+84", flag: "🇻🇳", format: "### ### ####" },
  { code: "PH" as CountryCode, name: "Philippines", nameFr: "Philippines", dialCode: "+63", flag: "🇵🇭", format: "#### ### ####" },
  { code: "TH" as CountryCode, name: "Thailand", nameFr: "Thaïlande", dialCode: "+66", flag: "🇹🇭", format: "##-###-####" },
  { code: "AU" as CountryCode, name: "Australia", nameFr: "Australie", dialCode: "+61", flag: "🇦🇺", format: "### ### ###" },
  { code: "NZ" as CountryCode, name: "New Zealand", nameFr: "Nouvelle-Zélande", dialCode: "+64", flag: "🇳🇿", format: "##-###-####" },
  { code: "EG" as CountryCode, name: "Egypt", nameFr: "Égypte", dialCode: "+20", flag: "🇪🇬", format: "### ### ####" },
  { code: "LB" as CountryCode, name: "Lebanon", nameFr: "Liban", dialCode: "+961", flag: "🇱🇧", format: "## ### ###" },
  { code: "SN" as CountryCode, name: "Senegal", nameFr: "Sénégal", dialCode: "+221", flag: "🇸🇳", format: "## ### ## ##" },
  { code: "CI" as CountryCode, name: "Ivory Coast", nameFr: "Côte d'Ivoire", dialCode: "+225", flag: "🇨🇮", format: "## ## ## ## ##" },
  { code: "CM" as CountryCode, name: "Cameroon", nameFr: "Cameroun", dialCode: "+237", flag: "🇨🇲", format: "### ## ## ##" },
  { code: "HT" as CountryCode, name: "Haiti", nameFr: "Haïti", dialCode: "+509", flag: "🇭🇹", format: "## ## ####" },
  { code: "UA" as CountryCode, name: "Ukraine", nameFr: "Ukraine", dialCode: "+380", flag: "🇺🇦", format: "## ### ## ##" },
  { code: "PT" as CountryCode, name: "Portugal", nameFr: "Portugal", dialCode: "+351", flag: "🇵🇹", format: "### ### ###" },
  { code: "NG" as CountryCode, name: "Nigeria", nameFr: "Nigéria", dialCode: "+234", flag: "🇳🇬", format: "### ### ####" },
].sort((a, b) => {
  const aName = a.nameFr || a.name;
  const bName = b.nameFr || b.name;
  return aName.localeCompare(bName);
});

interface PhoneInputProps {
  value: string;
  onChange: (value: string) => void;
  countryCode?: CountryCode;
  onCountryChange?: (code: CountryCode) => void;
  disabled?: boolean;
  error?: string;
  required?: boolean;
  label?: string;
  autoSetCountry?: string; // nationality or country to auto-set
}

export const PhoneInput = ({
  value,
  onChange,
  countryCode = "CA",
  onCountryChange,
  disabled = false,
  error,
  required = false,
  label,
  autoSetCountry,
}: PhoneInputProps) => {
  const { language } = useLanguage();
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(countryCode);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [validationError, setValidationError] = useState<string>("");

  const content = {
    fr: {
      label: "Numéro de téléphone",
      tooltipTitle: "Numéro de téléphone international",
      tooltip: "Vous pouvez entrer un numéro de téléphone de n'importe quel pays. L'indicatif international est obligatoire pour assurer le bon traitement de votre demande.",
      errorIncomplete: "Numéro incomplet",
      errorInvalid: "Format non valide pour ce pays",
      placeholder: "Numéro de téléphone",
      searchCountry: "Rechercher un pays...",
    },
    en: {
      label: "Phone Number",
      tooltipTitle: "International Phone Number",
      tooltip: "You can enter a phone number from any country. The international dialing code is mandatory to ensure proper processing of your request.",
      errorIncomplete: "Incomplete number",
      errorInvalid: "Invalid format for this country",
      placeholder: "Phone number",
      searchCountry: "Search for a country...",
    },
  };

  const t = content[language];

  // Auto-set country based on nationality or residence
  useEffect(() => {
    if (autoSetCountry) {
      const countryMap: Record<string, CountryCode> = {
        canadian: "CA",
        french: "FR",
        algerian: "DZ",
        moroccan: "MA",
        tunisian: "TN",
        american: "US",
        mexican: "MX",
        brazilian: "BR",
        british: "GB",
        spanish: "ES",
        italian: "IT",
        german: "DE",
        indian: "IN",
        pakistani: "PK",
        chinese: "CN",
        japanese: "JP",
        haitian: "HT",
        lebanese: "LB",
        nigerian: "NG",
        portuguese: "PT",
        vietnamese: "VN",
        ukrainian: "UA",
        Canada: "CA",
        France: "FR",
        USA: "US",
        Mexico: "MX",
      };
      
      const mappedCountry = countryMap[autoSetCountry];
      if (mappedCountry && mappedCountry !== selectedCountry) {
        handleCountryChange(mappedCountry);
      }
    }
  }, [autoSetCountry]);

  // Parse existing value on mount
  useEffect(() => {
    if (value && value.startsWith("+")) {
      try {
        const parsed = parsePhoneNumber(value);
        if (parsed) {
          setSelectedCountry(parsed.country as CountryCode);
          setPhoneNumber(parsed.nationalNumber);
          if (onCountryChange) {
            onCountryChange(parsed.country as CountryCode);
          }
        }
      } catch (e) {
        // If parsing fails, just use the raw value
        setPhoneNumber(value.replace(/^\+\d+\s*/, ""));
      }
    } else {
      setPhoneNumber(value);
    }
  }, []);

  const handleCountryChange = (code: CountryCode) => {
    setSelectedCountry(code);
    setValidationError("");
    if (onCountryChange) {
      onCountryChange(code);
    }
    
    // Update full phone number with new country code
    if (phoneNumber) {
      const country = countries.find(c => c.code === code);
      if (country) {
        const cleanNumber = phoneNumber.replace(/\D/g, "");
        const fullNumber = `${country.dialCode}${cleanNumber}`;
        onChange(fullNumber);
      }
    }
  };

  const formatPhoneNumber = (input: string, format: string): string => {
    const digits = input.replace(/\D/g, "");
    let formatted = "";
    let digitIndex = 0;

    for (let i = 0; i < format.length && digitIndex < digits.length; i++) {
      if (format[i] === "#") {
        formatted += digits[digitIndex];
        digitIndex++;
      } else {
        formatted += format[i];
      }
    }

    // Add remaining digits if any
    formatted += digits.slice(digitIndex);

    return formatted;
  };

  const handlePhoneChange = (input: string) => {
    const country = countries.find(c => c.code === selectedCountry);
    if (!country) return;

    // Remove all non-digit characters
    const cleanInput = input.replace(/\D/g, "");
    
    // Format according to country format
    const formatted = formatPhoneNumber(cleanInput, country.format);
    setPhoneNumber(formatted);

    // Create full international number
    const fullNumber = `${country.dialCode}${cleanInput}`;
    onChange(fullNumber);

    // Validate
    setValidationError("");
    if (cleanInput.length > 0) {
      try {
        const isValid = isValidPhoneNumber(fullNumber, selectedCountry);
        if (!isValid) {
          // Check if it's incomplete or invalid
          const expectedLength = country.format.split("#").length - 1;
          if (cleanInput.length < expectedLength) {
            setValidationError(t.errorIncomplete);
          } else {
            setValidationError(t.errorInvalid);
          }
        }
      } catch (e) {
        setValidationError(t.errorInvalid);
      }
    }
  };

  const displayError = error || validationError;

  return (
    <div className="space-y-2">
      {label && (
        <div className="flex items-center gap-2">
          <Label htmlFor="phone-input">
            {label || t.label}
            {required && <span className="text-destructive"> *</span>}
          </Label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="inline-flex items-center" aria-label={t.tooltipTitle}>
                  <Info className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p className="font-semibold mb-1">{t.tooltipTitle}</p>
                <p className="text-sm">{t.tooltip}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {disabled && (
            <Lock className="h-4 w-4 text-muted-foreground" aria-label="Locked" />
          )}
        </div>
      )}
      
      <div className="flex gap-2">
        {/* Country/Dial Code Selector */}
        <Select
          value={selectedCountry}
          onValueChange={(value) => handleCountryChange(value as CountryCode)}
          disabled={disabled}
        >
          <SelectTrigger className="w-[200px]" aria-label="Select country code">
            <SelectValue>
              {(() => {
                const country = countries.find(c => c.code === selectedCountry);
                return country ? (
                  <span className="flex items-center gap-2">
                    <span className="text-lg">{country.flag}</span>
                    <span className="font-medium">{country.dialCode}</span>
                  </span>
                ) : null;
              })()}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-[300px]">
            {countries.map((country) => (
              <SelectItem key={country.code} value={country.code}>
                <div className="flex items-center gap-2">
                  <span className="text-lg">{country.flag}</span>
                  <span>{language === "fr" ? country.nameFr : country.name}</span>
                  <span className="text-muted-foreground">({country.dialCode})</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Phone Number Input */}
        <Input
          id="phone-input"
          type="tel"
          value={phoneNumber}
          onChange={(e) => handlePhoneChange(e.target.value)}
          placeholder={t.placeholder}
          disabled={disabled}
          className={`flex-1 ${displayError ? "border-destructive" : ""}`}
          inputMode="numeric"
          aria-invalid={!!displayError}
          aria-describedby={displayError ? "phone-error" : undefined}
        />
      </div>

      {displayError && (
        <p id="phone-error" className="text-xs text-destructive" role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
};
