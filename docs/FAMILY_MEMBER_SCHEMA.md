# Family Member Schema Documentation

## Overview

This document describes the updated schema for the `Membres` array that is sent to the Power Automate Flow when creating a famille. Each family member now includes demande-related fields to enable the automatic creation of individual demande (RAMQ application) records for each family member.

## Updated JSON Schema

```json
{
    "type": "array",
    "items": {
        "type": "object",
        "properties": {
            "firstname": {
                "type": "string",
                "description": "First name of the family member"
            },
            "lastname": {
                "type": "string",
                "description": "Last name of the family member"
            },
            "middlename": {
                "type": "string",
                "description": "Middle name(s) of the family member"
            },
            "vos_nomnaissance": {
                "type": "string",
                "description": "Birth name (nom de naissance)"
            },
            "vos_nomusage": {
                "type": "string",
                "description": "Usage name (nom d'usage)"
            },
            "birthdate": {
                "type": "string",
                "format": "date-time",
                "description": "Date of birth in ISO 8601 format"
            },
            "vos_sexebiologique": {
                "type": "integer",
                "description": "Biological sex (951780000 = Female, 951780001 = Male)"
            },
            "gendercode": {
                "type": "integer",
                "description": "Gender code (1 = Female, 2 = Male, 3 = Other)"
            },
            "vos_nas": {
                "type": "string",
                "description": "Social Insurance Number (SIN/NAS)"
            },
            "vos_nationalite": {
                "type": "integer",
                "description": "Primary nationality code"
            },
            "vos_doublenationalite": {
                "type": "integer",
                "description": "Secondary nationality code (if applicable)"
            },
            "emailaddress1": {
                "type": "string",
                "format": "email",
                "description": "Email address"
            },
            "vos_roledanslafamille": {
                "type": "integer",
                "description": "Role in family (951780000 = Parent, 951780001 = Child, 951780002 = Legal Guardian, 951780003 = Authorized Representative, 951780004 = Parent's Spouse)"
            },
            "vos_representantfamiliale": {
                "type": "boolean",
                "description": "Whether this member is the family representative"
            },
            "contactid": {
                "type": "string",
                "description": "Contact ID if updating existing contact"
            },
            "membrefamilleid": {
                "type": "string",
                "description": "Membre famille ID if updating existing membership"
            },
            "address1_line1": {
                "type": "string",
                "description": "Primary address line 1"
            },
            "address1_line2": {
                "type": "string",
                "description": "Primary address line 2"
            },
            "address1_city": {
                "type": "string",
                "description": "Primary address city"
            },
            "address1_stateorprovince": {
                "type": "string",
                "description": "Primary address province"
            },
            "address1_postalcode": {
                "type": "string",
                "description": "Primary address postal code"
            },
            "address1_country": {
                "type": "string",
                "description": "Primary address country"
            },
            "address2_line1": {
                "type": "string",
                "description": "Secondary address line 1"
            },
            "address2_line2": {
                "type": "string",
                "description": "Secondary address line 2"
            },
            "address2_city": {
                "type": "string",
                "description": "Secondary address city"
            },
            "address2_stateorprovince": {
                "type": "string",
                "description": "Secondary address province"
            },
            "address2_postalcode": {
                "type": "string",
                "description": "Secondary address postal code"
            },
            "address2_country": {
                "type": "string",
                "description": "Secondary address country"
            },
            "telephone1": {
                "type": "string",
                "description": "Primary phone number"
            },
            "mobilephone": {
                "type": "string",
                "description": "Mobile phone number"
            },
            "vos_datearriveequebec": {
                "type": "string",
                "format": "date-time",
                "description": "Date of arrival in Quebec (for demande creation)"
            },
            "vos_dateetablissementquebec": {
                "type": "string",
                "format": "date-time",
                "description": "Date of establishment in Quebec (for demande creation)"
            },
            "vos_dernierpaysderesidence": {
                "type": "integer",
                "description": "Last country of residence code (for demande creation)"
            },
            "vos_statutactuel": {
                "type": "integer",
                "description": "Current status/situation code (for demande creation)"
            },
            "vos_situationactuelle": {
                "type": "integer",
                "description": "Current situation/pre-registration status code (for demande creation)"
            }
        },
        "required": [
            "firstname",
            "lastname",
            "birthdate",
            "vos_sexebiologique",
            "gendercode",
            "vos_nationalite",
            "vos_roledanslafamille",
            "vos_representantfamiliale"
        ]
    }
}
```

## New Fields for Demande Creation

The following fields have been added to enable automatic creation of individual demande records for each family member:

### `vos_datearriveequebec` (optional)
- **Type**: `string` (ISO 8601 date-time format)
- **Description**: Date when the family member arrived in Quebec
- **Purpose**: Required field for creating a demande/incident record
- **Default Value**: Should be pre-filled with the same value entered by the représentant familial in Step 1

### `vos_dateetablissementquebec` (optional)
- **Type**: `string` (ISO 8601 date-time format)
- **Description**: Date when the family member established residence in Quebec
- **Purpose**: Required field for creating a demande/incident record
- **Default Value**: Should be pre-filled with the same value entered by the représentant familial in Step 1

### `vos_dernierpaysderesidence` (optional)
- **Type**: `integer`
- **Description**: Code representing the last country of residence before coming to Quebec
- **Purpose**: Required field for creating a demande/incident record
- **Default Value**: Should be pre-filled with the same value entered by the représentant familial in Step 1
- **Example Values**:
  - `951780000`: Canada
  - `951780001`: France
  - `951780002`: Algeria
  - `951780003`: Morocco
  - (See `COUNTRY_CODES` constant for full list)

### `vos_statutactuel` (optional)
- **Type**: `integer`
- **Description**: Current immigration/citizenship status
- **Purpose**: Required field for creating a demande/incident record
- **Default Value**: Should be pre-filled with the same value entered by the représentant familial in Step 1
- **Possible Values**:
  - `951780000`: CITOYEN_CANADIEN (Canadian Citizen)
  - `951780001`: INDIEN_RECONNU (Recognized Indian)
  - `951780002`: REFUGIE (Refugee)
  - `951780003`: DEMANDEUR_ASILE (Asylum Seeker)
  - `951780004`: DEMANDEUR_RESIDENCE_PERMANENTE (Permanent Residence Applicant)

### `vos_situationactuelle` (optional)
- **Type**: `integer`
- **Description**: Current situation/reason for being in Quebec
- **Purpose**: Required field for creating a demande/incident record
- **Default Value**: Should be pre-filled with the same value entered by the représentant familial in Step 1
- **Possible Values**:
  - `951780000`: INSTALLATION_PERMANENTE (Permanent Settlement)
  - `951780001`: TRAVAIL_AGRICOLE (Agricultural Work)
  - `951780002`: SEJOUR_TEMPORAIRE (Temporary Stay)
  - `951780003`: ACCOMPAGNANT_RESIDENT (Accompanying Resident)

## Implementation Notes

### Pre-filling Demande Fields

When the représentant familial (family representative) adds family members in the form:

1. **Step 1** of the demande form captures the demande-related fields:
   - Date d'arrivée au Québec (`datearriveequebec`)
   - Date d'établissement au Québec (`dateetablissementquebec`)
   - Dernier pays de résidence (`dernierpaysderesidence`)
   - Statut actuel (`statutactuel`)
   - Situation actuelle (`situationactuelle`)

2. **When adding family members**, these fields should be:
   - Pre-filled with the same values from Step 1
   - Editable by the user if different circumstances apply to specific family members
   - Included in the `Membres` array when calling the Flow

### Using the `mapFamilyMemberToDynamics` Function

The service method has been updated to accept demande data:

```typescript
import { demandeService } from '@/services/demandeService';

// Get Step 1 data
const step1Data = demandeService.getStep1Data();

// Map each family member with demande data
const membres = familyMembers.map(member =>
  demandeService.mapFamilyMemberToDynamics(
    member.formData,
    member.familyRole,
    member.isFamilyRepresentative,
    member.contactId,
    member.membrefamilleId,
    step1Data // Pass Step 1 data to pre-fill demande fields
  )
);

// Create famille with demande data for each member
await demandeService.createFamille(contactId, demandeId, membres);
```

### Flow Processing

The Power Automate Flow should:

1. **Create Contact Records**: For each member in the `Membres` array
2. **Create Membre Famille Records**: Linking each contact to the famille
3. **Create Individual Demande Records**: For each family member using the provided demande fields:
   - `vos_datearriveequebec`
   - `vos_dateetablissementquebec`
   - `vos_dernierpaysderesidence`
   - `vos_statutactuel`
   - `vos_situationactuelle`
4. **Link Demandes**: Associate each demande with the corresponding contact and famille

## Example Payload

```json
{
  "ContactID": "12345-67890-abcde",
  "DemandeID": "demande-12345",
  "Membres": [
    {
      "firstname": "Marie",
      "lastname": "Dupont",
      "birthdate": "1985-03-15T00:00:00Z",
      "vos_sexebiologique": 951780000,
      "gendercode": 1,
      "vos_nationalite": 951780001,
      "vos_roledanslafamille": 951780000,
      "vos_representantfamiliale": true,
      "emailaddress1": "marie.dupont@example.com",
      "telephone1": "514-555-0100",
      "address1_line1": "123 Rue Principale",
      "address1_city": "Montreal",
      "address1_stateorprovince": "QC",
      "address1_postalcode": "H1A 1A1",
      "address1_country": "Canada",
      "vos_datearriveequebec": "2023-01-15T00:00:00Z",
      "vos_dateetablissementquebec": "2023-02-01T00:00:00Z",
      "vos_dernierpaysderesidence": 951780001,
      "vos_statutactuel": 951780004,
      "vos_situationactuelle": 951780000
    },
    {
      "firstname": "Pierre",
      "lastname": "Dupont",
      "birthdate": "2015-06-20T00:00:00Z",
      "vos_sexebiologique": 951780001,
      "gendercode": 2,
      "vos_nationalite": 951780001,
      "vos_roledanslafamille": 951780001,
      "vos_representantfamiliale": false,
      "address1_line1": "123 Rue Principale",
      "address1_city": "Montreal",
      "address1_stateorprovince": "QC",
      "address1_postalcode": "H1A 1A1",
      "address1_country": "Canada",
      "vos_datearriveequebec": "2023-01-15T00:00:00Z",
      "vos_dateetablissementquebec": "2023-02-01T00:00:00Z",
      "vos_dernierpaysderesidence": 951780001,
      "vos_statutactuel": 951780004,
      "vos_situationactuelle": 951780000
    }
  ]
}
```

## Migration Notes

### Backward Compatibility

The demande-related fields are **optional** in the schema, ensuring backward compatibility with existing implementations. If these fields are not provided:

- The Flow should still create contact and membre famille records
- Demande records may need to be created separately or the Flow should handle missing demande fields gracefully

### Required Changes in the Flow

The Power Automate Flow (`createFamille`) needs to be updated to:

1. **Parse demande fields** from each member in the `Membres` array
2. **Create individual demande/incident records** for each family member
3. **Handle optional fields** gracefully (check if demande fields exist before creating demande records)
4. **Return success confirmation** including created demande IDs if needed

## Testing Checklist

- [ ] Verify that demande fields are correctly pre-filled from Step 1 data
- [ ] Confirm that users can edit pre-filled demande fields for individual family members
- [ ] Test that the Flow creates individual demande records for each family member
- [ ] Verify that all demande records are properly linked to their respective contacts
- [ ] Ensure backward compatibility when demande fields are not provided
- [ ] Confirm that the schema validation accepts the new optional fields
