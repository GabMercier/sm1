import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Pencil, Trash2, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface Address {
  id: string;
  type: "principale" | "secondaire";
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postalCode: string;
  province?: string;
  country: string;
  isCorrespondence: boolean;
}

interface AddressTableProps {
  addresses: Address[];
  onAddressesChange: (addresses: Address[]) => void;
}

export const AddressTable = ({ addresses, onAddressesChange }: AddressTableProps) => {
  const { language } = useLanguage();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [formData, setFormData] = useState<Omit<Address, "id">>({
    type: "principale",
    addressLine1: "",
    addressLine2: "",
    city: "",
    postalCode: "",
    province: "",
    country: "Canada",
    isCorrespondence: false,
  });

  const content = {
    fr: {
      addAddress: "Ajouter une adresse",
      editAddress: "Modifier l'adresse",
      type: "Type",
      addressLine1: "Adresse (ligne 1)",
      addressLine2: "Adresse (ligne 2)",
      city: "Ville",
      postalCode: "Code postal",
      province: "Province",
      country: "Pays",
      isCorrespondence: "Adresse de correspondance",
      principale: "Principale",
      secondaire: "Secondaire",
      actions: "Actions",
      save: "Enregistrer",
      cancel: "Annuler",
      delete: "Supprimer",
      edit: "Modifier",
      noAddresses: "Aucune adresse enregistrée",
      correspondenceOnly: "Une seule adresse de correspondance autorisée",
      addressLine1Placeholder: "Numéro et nom de rue",
      addressLine2Placeholder: "Appartement, bureau (facultatif)",
      cityPlaceholder: "Ville",
      postalCodePlaceholder: "A1A 1A1",
      provincePlaceholder: "Province",
    },
    en: {
      addAddress: "Add Address",
      editAddress: "Edit Address",
      type: "Type",
      addressLine1: "Address (line 1)",
      addressLine2: "Address (line 2)",
      city: "City",
      postalCode: "Postal Code",
      province: "Province",
      country: "Country",
      isCorrespondence: "Correspondence Address",
      principale: "Primary",
      secondaire: "Secondary",
      actions: "Actions",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      noAddresses: "No saved addresses",
      correspondenceOnly: "Only one correspondence address allowed",
      addressLine1Placeholder: "Street number and name",
      addressLine2Placeholder: "Apartment, suite (optional)",
      cityPlaceholder: "City",
      postalCodePlaceholder: "A1A 1A1",
      provincePlaceholder: "Province",
    },
  };

  const t = content[language];

  const handleSave = () => {
    if (!formData.addressLine1 || !formData.city || !formData.postalCode || !formData.country) {
      return;
    }

    // Si on marque cette adresse comme correspondance, retirer le flag des autres
    if (formData.isCorrespondence) {
      addresses.forEach(addr => addr.isCorrespondence = false);
    }

    if (editingAddress) {
      const updatedAddresses = addresses.map(addr =>
        addr.id === editingAddress.id ? { ...formData, id: addr.id } : addr
      );
      onAddressesChange(updatedAddresses);
    } else {
      const newAddress: Address = {
        ...formData,
        id: crypto.randomUUID(),
      };
      onAddressesChange([...addresses, newAddress]);
    }

    resetForm();
  };

  const handleEdit = (address: Address) => {
    setEditingAddress(address);
    setFormData({
      type: address.type,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || "",
      city: address.city,
      postalCode: address.postalCode,
      province: address.province || "",
      country: address.country,
      isCorrespondence: address.isCorrespondence,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    onAddressesChange(addresses.filter(addr => addr.id !== id));
  };

  const resetForm = () => {
    setFormData({
      type: "principale",
      addressLine1: "",
      addressLine2: "",
      city: "",
      postalCode: "",
      province: "",
      country: "Canada",
      isCorrespondence: false,
    });
    setEditingAddress(null);
    setIsDialogOpen(false);
  };

  const handleCorrespondenceChange = (checked: boolean) => {
    // Si on essaie de cocher et qu'il y a déjà une adresse de correspondance
    if (checked && !editingAddress) {
      const hasCorrespondence = addresses.some(addr => addr.isCorrespondence);
      if (hasCorrespondence) {
        return; // Empêcher
      }
    }
    setFormData({ ...formData, isCorrespondence: checked });
  };

  return (
    <div className="space-y-4">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" className="gap-2" onClick={resetForm}>
            <Plus className="w-4 h-4" />
            {t.addAddress}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAddress ? t.editAddress : t.addAddress}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="type">{t.type} *</Label>
              <Select value={formData.type} onValueChange={(value: "principale" | "secondaire") => setFormData({ ...formData, type: value })}>
                <SelectTrigger id="type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="principale">{t.principale}</SelectItem>
                  <SelectItem value="secondaire">{t.secondaire}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="addressLine1">{t.addressLine1} *</Label>
              <Input
                id="addressLine1"
                value={formData.addressLine1}
                onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                placeholder={t.addressLine1Placeholder}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="addressLine2">{t.addressLine2}</Label>
              <Input
                id="addressLine2"
                value={formData.addressLine2}
                onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                placeholder={t.addressLine2Placeholder}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">{t.city} *</Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder={t.cityPlaceholder}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="postalCode">{t.postalCode} *</Label>
                <Input
                  id="postalCode"
                  value={formData.postalCode}
                  onChange={(e) => setFormData({ ...formData, postalCode: e.target.value.toUpperCase() })}
                  placeholder={t.postalCodePlaceholder}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="province">{t.province}</Label>
                <Input
                  id="province"
                  value={formData.province}
                  onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                  placeholder={t.provincePlaceholder}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">{t.country} *</Label>
              <Select value={formData.country} onValueChange={(value) => setFormData({ ...formData, country: value })}>
                <SelectTrigger id="country">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Canada">Canada</SelectItem>
                  <SelectItem value="France">France</SelectItem>
                  <SelectItem value="USA">États-Unis</SelectItem>
                  <SelectItem value="Mexico">Mexique</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-start space-x-3 border border-border rounded-lg p-4 bg-muted/30">
              <Checkbox
                id="isCorrespondence"
                checked={formData.isCorrespondence}
                onCheckedChange={handleCorrespondenceChange}
              />
              <div className="space-y-1">
                <Label htmlFor="isCorrespondence" className="font-medium cursor-pointer flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  {t.isCorrespondence}
                </Label>
                <p className="text-xs text-muted-foreground">{t.correspondenceOnly}</p>
              </div>
            </div>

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

      {addresses.length > 0 ? (
        <div className="border border-border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.type}</TableHead>
                <TableHead>{t.addressLine1}</TableHead>
                <TableHead>{t.city}</TableHead>
                <TableHead>{t.postalCode}</TableHead>
                <TableHead className="text-center">{t.isCorrespondence}</TableHead>
                <TableHead className="text-right">{t.actions}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {addresses.map((address) => (
                <TableRow key={address.id}>
                  <TableCell>
                    <Badge variant={address.type === "principale" ? "default" : "secondary"}>
                      {address.type === "principale" ? t.principale : t.secondaire}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {address.addressLine1}
                    {address.addressLine2 && <div className="text-xs text-muted-foreground">{address.addressLine2}</div>}
                  </TableCell>
                  <TableCell>{address.city}</TableCell>
                  <TableCell>{address.postalCode}</TableCell>
                  <TableCell className="text-center">
                    {address.isCorrespondence && (
                      <Badge variant="outline" className="gap-1 bg-primary/10 text-primary border-primary/20">
                        <Mail className="w-3 h-3" />
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(address)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(address.id)}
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
          {t.noAddresses}
        </div>
      )}
    </div>
  );
};
