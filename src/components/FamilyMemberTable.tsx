import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Pencil, Trash2, CalendarIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { fr, enCA } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";

export interface FamilyMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: Date | undefined;
  familyRole: string;
  isFamilyRepresentative?: boolean;
  role?: string;
  membrefamilleId?: string; // vos_membrefamilleid for updates
}

interface FamilyMemberTableProps {
  members: FamilyMember[];
  onMembersChange: (members: FamilyMember[]) => void;
}

export const FamilyMemberTable = ({ members, onMembersChange }: FamilyMemberTableProps) => {
  const { language } = useLanguage();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [formData, setFormData] = useState<Omit<FamilyMember, "id">>({
    firstName: "",
    lastName: "",
    email: "",
    dateOfBirth: undefined,
    familyRole: "",
    isFamilyRepresentative: false,
  });

  const content = {
    fr: {
      addMember: "Ajouter un membre",
      editMember: "Modifier le membre",
      firstName: "Prénom",
      lastName: "Nom",
      email: "Courriel",
      dateOfBirth: "Date de naissance",
      familyRole: "Rôle dans la famille",
      role: "Rôle",
      actions: "Actions",
      save: "Enregistrer",
      cancel: "Annuler",
      delete: "Supprimer",
      edit: "Modifier",
      noMembers: "Aucun membre enregistré",
      pickDate: "Choisir une date",
      emailPlaceholder: "exemple@courriel.com",
      familyRepresentative: "Représentant familiale",
      familyRepresentativeHelp: "Cette personne peut agir au nom de la famille",
      familyRoleOptions: {
        parent: "Parent",
        child: "Enfant",
        legalGuardian: "Tuteur légal",
        authorizedRepresentative: "Représentant autorisé",
        parentSpouse: "Conjoint du parent",
      },
    },
    en: {
      addMember: "Add Member",
      editMember: "Edit Member",
      firstName: "First Name",
      lastName: "Last Name",
      email: "Email",
      dateOfBirth: "Date of Birth",
      familyRole: "Family Role",
      role: "Role",
      actions: "Actions",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      noMembers: "No members registered",
      pickDate: "Pick a date",
      emailPlaceholder: "example@email.com",
      familyRepresentative: "Family Representative",
      familyRepresentativeHelp: "This person can act on behalf of the family",
      familyRoleOptions: {
        parent: "Parent",
        child: "Child",
        legalGuardian: "Legal Guardian",
        authorizedRepresentative: "Authorized Representative",
        parentSpouse: "Parent's Spouse",
      },
    },
  };

  const t = content[language];

  const handleSave = () => {
    if (!formData.firstName || !formData.lastName || !formData.familyRole || !formData.dateOfBirth) {
      logger.debug('Validation failed:', { firstName: formData.firstName, lastName: formData.lastName, familyRole: formData.familyRole, dateOfBirth: formData.dateOfBirth });
      return;
    }

    if (editingMember) {
      const updatedMembers = members.map(member =>
        member.id === editingMember.id ? { ...member, ...formData } : member
      );
      onMembersChange(updatedMembers);
    } else {
      const newMember: FamilyMember = {
        ...formData,
        id: crypto.randomUUID(),
      };
      onMembersChange([...members, newMember]);
    }

    resetForm();
  };

  const handleEdit = (member: FamilyMember) => {
    setEditingMember(member);
    setFormData({
      firstName: member.firstName,
      lastName: member.lastName,
      email: member.email,
      dateOfBirth: member.dateOfBirth,
      familyRole: member.familyRole,
      isFamilyRepresentative: member.isFamilyRepresentative || false,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    onMembersChange(members.filter(member => member.id !== id));
  };

  const resetForm = () => {
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      dateOfBirth: undefined,
      familyRole: "",
      isFamilyRepresentative: false,
    });
    setEditingMember(null);
    setIsDialogOpen(false);
  };

  const getFamilyRoleBadgeVariant = (familyRole: string): "default" | "secondary" | "outline" => {
    if (familyRole === "parent" || familyRole === "parentSpouse") return "default";
    if (familyRole === "child") return "secondary";
    return "outline";
  };

  return (
    <div className="space-y-4">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" className="gap-2" onClick={resetForm}>
            <Plus className="w-4 h-4" />
            {t.addMember}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingMember ? t.editMember : t.addMember}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">{t.firstName} *</Label>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  placeholder={t.firstName}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">{t.lastName} *</Label>
                <Input
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  placeholder={t.lastName}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dateOfBirth">{t.dateOfBirth} *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    id="dateOfBirth"
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.dateOfBirth && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.dateOfBirth ? (
                      format(formData.dateOfBirth, "PP", { locale: language === "fr" ? fr : enCA })
                    ) : (
                      <span>{t.pickDate}</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 pointer-events-auto" align="start">
                  <Calendar
                    mode="single"
                    selected={formData.dateOfBirth}
                    onSelect={(date) => {
                      // Calculate age if date is selected
                      if (date) {
                        const today = new Date();
                        const age = today.getFullYear() - date.getFullYear();
                        const monthDiff = today.getMonth() - date.getMonth();
                        const dayDiff = today.getDate() - date.getDate();
                        const adjustedAge = monthDiff < 0 || (monthDiff === 0 && dayDiff < 0) ? age - 1 : age;

                        // Clear email if under 14 years old
                        if (adjustedAge < 14) {
                          setFormData({ ...formData, dateOfBirth: date, email: "" });
                        } else {
                          setFormData({ ...formData, dateOfBirth: date });
                        }
                      } else {
                        setFormData({ ...formData, dateOfBirth: date });
                      }
                    }}
                    disabled={(date) => {
                      const today = new Date();
                      return date > today || date < new Date("1900-01-01");
                    }}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Only show email field if member is 14 years old or older */}
            {formData.dateOfBirth && (() => {
              const today = new Date();
              const age = today.getFullYear() - formData.dateOfBirth.getFullYear();
              const monthDiff = today.getMonth() - formData.dateOfBirth.getMonth();
              const dayDiff = today.getDate() - formData.dateOfBirth.getDate();
              const adjustedAge = monthDiff < 0 || (monthDiff === 0 && dayDiff < 0) ? age - 1 : age;
              return adjustedAge >= 14;
            })() && (
              <div className="space-y-2">
                <Label htmlFor="email">{t.email}</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={t.emailPlaceholder}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="familyRole">{t.familyRole} *</Label>
              <Select value={formData.familyRole} onValueChange={(value) => setFormData({ ...formData, familyRole: value })}>
                <SelectTrigger id="familyRole">
                  <SelectValue placeholder={t.familyRole} />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(t.familyRoleOptions).map(([key, value]) => (
                    <SelectItem key={key} value={key}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Show family representative checkbox only for parent or parentSpouse roles */}
            {(formData.familyRole === "parent" || formData.familyRole === "parentSpouse") && (
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="isFamilyRepresentative"
                  checked={formData.isFamilyRepresentative}
                  onCheckedChange={(checked) => setFormData({ ...formData, isFamilyRepresentative: checked as boolean })}
                />
                <Label htmlFor="isFamilyRepresentative" className="text-sm font-normal cursor-pointer">
                  {t.familyRepresentative}
                  <span className="text-muted-foreground ml-1">({t.familyRepresentativeHelp})</span>
                </Label>
              </div>
            )}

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

      {members.length > 0 && (
        <div className="border border-border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.firstName}</TableHead>
                <TableHead>{t.lastName}</TableHead>
                <TableHead>{t.email}</TableHead>
                <TableHead>{t.dateOfBirth}</TableHead>
                <TableHead>{t.familyRole}</TableHead>
                <TableHead>{t.role}</TableHead>
                <TableHead className="text-right">{t.actions}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="font-medium">{member.firstName}</TableCell>
                  <TableCell>{member.lastName}</TableCell>
                  <TableCell className="text-muted-foreground">{member.email || "-"}</TableCell>
                  <TableCell>
                    {member.dateOfBirth
                      ? format(member.dateOfBirth, "PP", { locale: language === "fr" ? fr : enCA })
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getFamilyRoleBadgeVariant(member.familyRole)}>
                      {t.familyRoleOptions[member.familyRole as keyof typeof t.familyRoleOptions] || member.familyRole}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {member.isFamilyRepresentative && (
                      <Badge variant="default" className="bg-primary">
                        {t.familyRepresentative}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(member)}
                        disabled={member.role === "family_representative"}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(member.id)}
                        disabled={member.role === "family_representative"}
                        className="disabled:opacity-50 disabled:cursor-not-allowed"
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
      )}
    </div>
  );
};
