const fs = require('fs');
const path = require('path');

const filePath = 'c:\\Users\\gmercierblouin\\OneDrive - Solutions Victrix Inc, les\\Bureau\\contact-profile.json';
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const outputjson = JSON.parse(data.body.outputjson);

console.log('=== CONTACT PROFILE ANALYSIS ===\n');
console.log('Number of rows in value:', outputjson.value.length);

// Extract unique family members
const members = new Map();
outputjson.value.forEach(row => {
  const m = row['vos_MembreFamille_Contact'];
  if (m && m.vos_membrefamilleid) {
    if (!members.has(m.vos_membrefamilleid)) {
      members.set(m.vos_membrefamilleid, {
        name: m.vos_name,
        familyId: m._vos_famille_value,
        contactId: m._vos_contact_value,
        role: m.vos_roledanslafamillename
      });
    }
  }
});

console.log('\n--- Unique Family Members ---');
console.log('Count:', members.size);
members.forEach((v, k) => {
  console.log(`  - ${v.name} | Role: ${v.role || 'N/A'} | Family: ${v.familyId ? v.familyId.substring(0, 8) + '...' : 'none'}`);
});

// Unique families
const families = new Set();
members.forEach(m => {
  if (m.familyId) families.add(m.familyId);
});
console.log('\n--- Unique Families ---');
console.log('Count:', families.size);
families.forEach(f => console.log(`  - ${f}`));

// Check for portalComments in any row
console.log('\n--- Portal Comments Check ---');
const firstRow = outputjson.value[0];
const rowKeys = Object.keys(firstRow);
console.log('Keys in first row that contain "comment" or "portal":', rowKeys.filter(k => k.toLowerCase().includes('comment') || k.toLowerCase().includes('portal')));

// Check notes
const notes = data.body.notes;
if (notes) {
  const notesJson = JSON.parse(notes);
  console.log('\n--- Notes ---');
  console.log('Notes count:', notesJson.value ? notesJson.value.length : 0);
}

// Check output (portalComments should be here)
const output = JSON.parse(data.body.output);
console.log('\n--- Portal Comments (from output) ---');
console.log('Portal comments count:', output.value ? output.value.length : 0);
if (output.value && output.value.length > 0) {
  // Check unique regardingobjectid values
  const regardingIds = new Set();
  output.value.forEach(c => {
    if (c._regardingobjectid_value) regardingIds.add(c._regardingobjectid_value);
  });
  console.log('Unique regardingobjectid (incident IDs):', regardingIds.size);
  regardingIds.forEach(id => console.log(`  - ${id}`));
}

// Check incidents
console.log('\n--- Incidents ---');
const incidents = new Map();
outputjson.value.forEach(row => {
  const active = row['ActiveIncident'];
  const customer = row['CustomerIncident'];
  if (active && active.incidentid && !incidents.has(active.incidentid)) {
    incidents.set(active.incidentid, { title: active.title, type: 'ActiveIncident' });
  }
  if (customer && customer.incidentid && !incidents.has(customer.incidentid)) {
    incidents.set(customer.incidentid, { title: customer.title, type: 'CustomerIncident' });
  }
});
console.log('Unique incidents:', incidents.size);
incidents.forEach((v, k) => console.log(`  - ${k} | ${v.title} (${v.type})`));
