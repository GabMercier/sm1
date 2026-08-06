import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PhoneInput } from "@/components/PhoneInput";
import { CountryCode } from "libphonenumber-js";

export interface Phone {
  id: string;
  type: "principal" | "secondaire";
  countryCode: CountryCode;
  number: string;
}

interface PhoneTableProps {
  phones: Phone[];
  onPhonesChange: (phones: Phone[]) => void;
  autoSetCountry?: string;
}

export const PhoneTable = ({ phones, onPhonesChange, autoSetCountry }: PhoneTableProps) => {
  const { language } = useLanguage();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPhone, setEditingPhone] = useState<Phone | null>(null);
  const [formData, setFormData] = useState<Omit<Phone, "id">>({
    type: "principal",
    countryCode: "CA",
    number: "",
  });

  const content = {
    fr: {
      addPhone: "Ajouter un numéro",
      editPhone: "Modifier le numéro",
      type: "Type",
      country: "Pays",
      number: "Numéro",
      principal: "Principal",
      secondaire: "Secondaire",
      actions: "Actions",
      save: "Enregistrer",
      cancel: "Annuler",
      delete: "Supprimer",
      edit: "Modifier",
      noPhones: "Aucun numéro enregistré",
      phoneLabel: "Numéro de téléphone",
    },
    en: {
      addPhone: "Add Phone Number",
      editPhone: "Edit Phone Number",
      type: "Type",
      country: "Country",
      number: "Number",
      principal: "Primary",
      secondaire: "Secondary",
      actions: "Actions",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      noPhones: "No phone numbers saved",
      phoneLabel: "Phone Number",
    },
  };

  const t = content[language];

  const getCountryName = (code: CountryCode): string => {
    const countryNames: Record<CountryCode, { fr: string; en: string }> = {
      CA: { fr: "Canada", en: "Canada" },
      US: { fr: "États-Unis", en: "United States" },
      FR: { fr: "France", en: "France" },
      DZ: { fr: "Algérie", en: "Algeria" },
      MA: { fr: "Maroc", en: "Morocco" },
      TN: { fr: "Tunisie", en: "Tunisia" },
      GB: { fr: "Royaume-Uni", en: "United Kingdom" },
      ES: { fr: "Espagne", en: "Spain" },
      IT: { fr: "Italie", en: "Italy" },
      DE: { fr: "Allemagne", en: "Germany" },
      BE: { fr: "Belgique", en: "Belgium" },
      CH: { fr: "Suisse", en: "Switzerland" },
      MX: { fr: "Mexique", en: "Mexico" },
      BR: { fr: "Brésil", en: "Brazil" },
      AR: { fr: "Argentine", en: "Argentina" },
      CL: { fr: "Chili", en: "Chile" },
      CO: { fr: "Colombie", en: "Colombia" },
      IN: { fr: "Inde", en: "India" },
      PK: { fr: "Pakistan", en: "Pakistan" },
      CN: { fr: "Chine", en: "China" },
      JP: { fr: "Japon", en: "Japan" },
      KR: { fr: "Corée du Sud", en: "South Korea" },
      VN: { fr: "Viêt Nam", en: "Vietnam" },
      PH: { fr: "Philippines", en: "Philippines" },
      TH: { fr: "Thaïlande", en: "Thailand" },
      AU: { fr: "Australie", en: "Australia" },
      NZ: { fr: "Nouvelle-Zélande", en: "New Zealand" },
      EG: { fr: "Égypte", en: "Egypt" },
      LB: { fr: "Liban", en: "Lebanon" },
      SN: { fr: "Sénégal", en: "Senegal" },
      CI: { fr: "Côte d'Ivoire", en: "Ivory Coast" },
      CM: { fr: "Cameroun", en: "Cameroon" },
      HT: { fr: "Haïti", en: "Haiti" },
      UA: { fr: "Ukraine", en: "Ukraine" },
      PT: { fr: "Portugal", en: "Portugal" },
      NG: { fr: "Nigéria", en: "Nigeria" },
    } as Record<CountryCode, { fr: string; en: string }>;

    return countryNames[code]?.[language] || code;
  };

  const getCountryFlag = (code: CountryCode): string => {
    const flags: Record<string, string> = {
      CA: "🇨🇦", US: "🇺🇸", FR: "🇫🇷", DZ: "🇩🇿", MA: "🇲🇦", TN: "🇹🇳",
      GB: "🇬🇧", ES: "🇪🇸", IT: "🇮🇹", DE: "🇩🇪", BE: "🇧🇪", CH: "🇨🇭",
      MX: "🇲🇽", BR: "🇧🇷", AR: "🇦🇷", CL: "🇨🇱", CO: "🇨🇴", IN: "🇮🇳",
      PK: "🇵🇰", CN: "🇨🇳", JP: "🇯🇵", KR: "🇰🇷", VN: "🇻🇳", PH: "🇵🇭",
      TH: "🇹🇭", AU: "🇦🇺", NZ: "🇳🇿", EG: "🇪🇬", LB: "🇱🇧", SN: "🇸🇳",
      CI: "🇨🇮", CM: "🇨🇲", HT: "🇭🇹", UA: "🇺🇦", PT: "🇵🇹", NG: "🇳🇬",
    };
    return flags[code] || "🌍";
  };

  const handleSave = () => {
    if (!formData.number) {
      return;
    }

    if (editingPhone) {
      const updatedPhones = phones.map(phone =>
        phone.id === editingPhone.id ? { ...formData, id: phone.id } : phone
      );
      onPhonesChange(updatedPhones);
    } else {
      const newPhone: Phone = {
        ...formData,
        id: crypto.randomUUID(),
      };
      onPhonesChange([...phones, newPhone]);
    }

    resetForm();
  };

  const handleEdit = (phone: Phone) => {
    setEditingPhone(phone);
    setFormData({
      type: phone.type,
      countryCode: phone.countryCode,
      number: phone.number,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    onPhonesChange(phones.filter(phone => phone.id !== id));
  };

  const resetForm = () => {
    setFormData({
      type: "principal",
      countryCode: "CA",
      number: "",
    });
    setEditingPhone(null);
    setIsDialogOpen(false);
  };

  return (
    <div className="space-y-4">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" className="gap-2" onClick={resetForm}>
            <Plus className="w-4 h-4" />
            {t.addPhone}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingPhone ? t.editPhone : t.addPhone}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="type">{t.type} *</Label>
              <Select value={formData.type} onValueChange={(value: "principal" | "secondaire") => setFormData({ ...formData, type: value })}>
                <SelectTrigger id="type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="principal">{t.principal}</SelectItem>
                  <SelectItem value="secondaire">{t.secondaire}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <PhoneInput
              value={formData.number}
              onChange={(value) => setFormData({ ...formData, number: value })}
              countryCode={formData.countryCode}
              onCountryChange={(code) => setFormData({ ...formData, countryCode: code })}
              required
              label={t.phoneLabel}
              autoSetCountry={autoSetCountry}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={resetForm}>
                {t.cancel}
              </Button>
              <Button type="button" onClick={handleSave}>
                {t.save}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {phones.length > 0 ? (
        <div className="border border-border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.type}</TableHead>
                <TableHead>{t.country}</TableHead>
                <TableHead>{t.number}</TableHead>
                <TableHead className="text-right">{t.actions}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {phones.map((phone) => (
                <TableRow key={phone.id}>
                  <TableCell>
                    <Badge variant={phone.type === "principal" ? "default" : "secondary"}>
                      {phone.type === "principal" ? t.principal : t.secondaire}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{getCountryFlag(phone.countryCode)}</span>
                      <span>{getCountryName(phone.countryCode)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{phone.number}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(phone)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(phone.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="text-center py-8 text-muted-foreground border border-dashed border-border rounded-lg">
          {t.noPhones}
        </div>
      )}
    </div>
  );
};
