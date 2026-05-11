import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'server', 'data');
const today = '2026-05-07';
const now = `${today}T09:30:00.000Z`;

function write(name, rows) {
  fs.writeFileSync(path.join(DATA_DIR, `${name}.json`), JSON.stringify(rows, null, 2));
}

const rateLibrary = [
  { code: 'CIV-SET-010', description: 'Survey set-out and DBYD review', category: 'Preliminaries', unit: 'ea', labourHoursPerUnit: 3, materialPerUnit: 0, benchmarkDirectCostPerUnit: 285, notes: 'Pre-start planning and service location.' },
  { code: 'CIV-EXC-020', description: 'Open trench excavation to 900mm', category: 'Civil', unit: 'm', labourHoursPerUnit: 0.22, materialPerUnit: 18, benchmarkDirectCostPerUnit: 62, notes: 'Includes spoil handling to stockpile.' },
  { code: 'CIV-CON-063', description: 'Supply and install 63mm orange conduit', category: 'Conduit', unit: 'm', labourHoursPerUnit: 0.14, materialPerUnit: 32, benchmarkDirectCostPerUnit: 58, notes: 'Traffic signal conduit.' },
  { code: 'CIV-CON-100', description: 'Supply and install 100mm orange conduit', category: 'Conduit', unit: 'm', labourHoursPerUnit: 0.16, materialPerUnit: 46, benchmarkDirectCostPerUnit: 78, notes: 'Road crossing conduit.' },
  { code: 'CIV-PIT-600', description: 'Install 600 x 600 concrete pit', category: 'Pits', unit: 'ea', labourHoursPerUnit: 4, materialPerUnit: 640, benchmarkDirectCostPerUnit: 1080, notes: 'Includes bedding and reinstatement.' },
  { code: 'ELE-CAB-035', description: 'Haul and tag ELV signal cable', category: 'Electrical', unit: 'm', labourHoursPerUnit: 0.12, materialPerUnit: 12, benchmarkDirectCostPerUnit: 36, notes: 'Cable pull and labelling.' },
  { code: 'RDW-BFL-010', description: 'Backfill, compact and make safe', category: 'Roadworks', unit: 'm', labourHoursPerUnit: 0.18, materialPerUnit: 22, benchmarkDirectCostPerUnit: 56, notes: 'Includes compaction records.' },
  { code: 'RDW-ASP-020', description: 'Temporary asphalt reinstatement', category: 'Roadworks', unit: 'm2', labourHoursPerUnit: 0.25, materialPerUnit: 48, benchmarkDirectCostPerUnit: 90, notes: 'Temporary seal before final works.' }
];

const quoteItems = {
  smith: [
    { code: 'CIV-SET-010', description: 'CIV-SET-010 - Survey set-out and DBYD review', qty: 1, unit: 'ea', rate: 342, total: 342 },
    { code: 'CIV-EXC-020', description: 'CIV-EXC-020 - Open trench excavation to 900mm', qty: 42, unit: 'm', rate: 74.4, total: 3124.8 },
    { code: 'CIV-CON-100', description: 'CIV-CON-100 - Supply and install 100mm orange conduit', qty: 36, unit: 'm', rate: 93.6, total: 3369.6 },
    { code: 'CIV-PIT-600', description: 'CIV-PIT-600 - Install 600 x 600 concrete pit', qty: 3, unit: 'ea', rate: 1296, total: 3888 },
    { code: 'RDW-BFL-010', description: 'RDW-BFL-010 - Backfill, compact and make safe', qty: 42, unit: 'm', rate: 67.2, total: 2822.4 }
  ],
  brown: [
    { code: 'CIV-SET-010', description: 'CIV-SET-010 - Survey set-out and DBYD review', qty: 1, unit: 'ea', rate: 342, total: 342 },
    { code: 'CIV-EXC-020', description: 'CIV-EXC-020 - Open trench excavation to 900mm', qty: 30, unit: 'm', rate: 74.4, total: 2232 },
    { code: 'CIV-CON-063', description: 'CIV-CON-063 - Supply and install 63mm orange conduit', qty: 48, unit: 'm', rate: 69.6, total: 3340.8 },
    { code: 'ELE-CAB-035', description: 'ELE-CAB-035 - Haul and tag ELV signal cable', qty: 52, unit: 'm', rate: 43.2, total: 2246.4 },
    { code: 'RDW-ASP-020', description: 'RDW-ASP-020 - Temporary asphalt reinstatement', qty: 14, unit: 'm2', rate: 108, total: 1512 }
  ],
  victoria: [
    { code: 'CIV-SET-010', description: 'CIV-SET-010 - Survey set-out and DBYD review', qty: 1, unit: 'ea', rate: 342, total: 342 },
    { code: 'CIV-PIT-600', description: 'CIV-PIT-600 - Install 600 x 600 concrete pit', qty: 2, unit: 'ea', rate: 1296, total: 2592 },
    { code: 'ELE-CAB-035', description: 'ELE-CAB-035 - Haul and tag ELV signal cable', qty: 65, unit: 'm', rate: 43.2, total: 2808 },
    { code: 'RDW-BFL-010', description: 'RDW-BFL-010 - Backfill, compact and make safe', qty: 18, unit: 'm', rate: 67.2, total: 1209.6 }
  ],
  airport: [
    { code: 'CIV-EXC-020', description: 'CIV-EXC-020 - Open trench excavation to 900mm', qty: 54, unit: 'm', rate: 74.4, total: 4017.6 },
    { code: 'RDW-BFL-010', description: 'RDW-BFL-010 - Backfill, compact and make safe', qty: 54, unit: 'm', rate: 67.2, total: 3628.8 },
    { code: 'RDW-ASP-020', description: 'RDW-ASP-020 - Temporary asphalt reinstatement', qty: 28, unit: 'm2', rate: 108, total: 3024 }
  ]
};

function total(items) { return Number(items.reduce((s, x) => s + Number(x.total || 0), 0).toFixed(2)); }

const quotes = [
  { id: 'Q-2601', quote_number: 'Q-2601', client: 'Metro Signals Alliance', site: 'Smith St Intersection Upgrade', status: 'Awarded', scope: 'Civil conduits, pits and temporary reinstatement for traffic signal upgrade.', items: quoteItems.smith, total: total(quoteItems.smith), converted_job_id: 'J-1001', updated_at: now },
  { id: 'Q-2602', quote_number: 'Q-2602', client: 'Greater West Projects', site: 'Brown Rd Signal Upgrade', status: 'Awarded', scope: 'Conduit run, cable haul and asphalt make safe works.', items: quoteItems.brown, total: total(quoteItems.brown), converted_job_id: 'J-1002', updated_at: now },
  { id: 'Q-2603', quote_number: 'Q-2603', client: 'VicRoads Electrical', site: 'Victoria Rd Pit Renewal', status: 'Awarded', scope: 'Pit replacement, cable pull and backfill package.', items: quoteItems.victoria, total: total(quoteItems.victoria), converted_job_id: 'J-1003', updated_at: now },
  { id: 'Q-2604', quote_number: 'Q-2604', client: 'Airport Corridor Works', site: 'Airport Rd Roadworks', status: 'Sent', scope: 'Road opening, backfill and temporary asphalt patching.', items: quoteItems.airport, total: total(quoteItems.airport), updated_at: now },
  { id: 'Q-2605', quote_number: 'Q-2605', client: 'Northern Utilities', site: 'North Link Drainage Tie-in', status: 'Draft', scope: 'Preliminary drainage and conduit coordination allowance.', items: quoteItems.brown.slice(0, 3), total: total(quoteItems.brown.slice(0, 3)), updated_at: now }
];

const jobs = [
  { id: 'J-1001', job_number: 'J-1001', quote_id: 'Q-2601', main_po_number: 'PO-MSA-4491', client: 'Metro Signals Alliance', site: 'Smith St Intersection Upgrade', status: 'Active', current_phase: 'Civil Works', manager: 'AA', progress: 46, quote_value: quotes[0].total, created_at: '2026-05-01T08:00:00.000Z' },
  { id: 'J-1002', job_number: 'J-1002', quote_id: 'Q-2602', main_po_number: 'PO-GWP-1187', client: 'Greater West Projects', site: 'Brown Rd Signal Upgrade', status: 'Active', current_phase: 'Electrical / Cable', manager: 'AH', progress: 32, quote_value: quotes[1].total, created_at: '2026-05-02T08:00:00.000Z' },
  { id: 'J-1003', job_number: 'J-1003', quote_id: 'Q-2603', main_po_number: 'PO-VRE-9022', client: 'VicRoads Electrical', site: 'Victoria Rd Pit Renewal', status: 'Planned', current_phase: 'Pre Install', manager: 'AA', progress: 12, quote_value: quotes[2].total, created_at: '2026-05-03T08:00:00.000Z' }
];

const staff = [
  { id: 'S-AZ', full_name: 'Abdulhalim Zakaria', short_name: 'AZ', role: 'Civil Crew', trade: 'Civil', status: 'Active', email: 'abdulhalim.zakaria@amteksol.com.au', training: ['Site induction', 'AMTEK safety induction'], tickets: [{ name: 'White Card', expiry: '2027-05-31', photo: '' }], notes: 'Imported demo staff record.' },
  { id: 'S-BM', full_name: 'Brad Maxwell', short_name: 'BM', role: 'Civil Crew', trade: 'Civil', status: 'Active', email: 'brad.maxwell@amteksol.com.au', training: ['Site induction'], tickets: [{ name: 'Excavator VOC', expiry: '2026-08-20', photo: '' }], notes: '' },
  { id: 'S-DE', full_name: 'Daniel Ellul', short_name: 'DE', role: 'Civil Crew', trade: 'Civil', status: 'Active', email: 'daniel.ellul@amteksol.com.au', training: ['AMTEK safety induction'], tickets: [{ name: 'Dogging Ticket', expiry: '2026-06-28', photo: '' }], notes: '' },
  { id: 'S-AI', full_name: 'Andrija Ivanovic', short_name: 'AI', role: 'Electrical Crew', trade: 'Electrical', status: 'Active', email: 'andrija.ivanovic@amteksol.com.au', training: ['Electrical isolation'], tickets: [{ name: 'EWP', expiry: '2026-09-12', photo: '' }], notes: '' },
  { id: 'S-AK', full_name: 'Anthony Kelly', short_name: 'AK', role: 'Electrical Crew', trade: 'Electrical', status: 'Active', email: 'anthony.kelly@amteksol.com.au', training: ['Electrical isolation'], tickets: [{ name: 'Electrical Licence', expiry: '2027-02-10', photo: '' }], notes: '' },
  { id: 'S-CC', full_name: 'Cameron Casson', short_name: 'CC', role: 'Electrical Crew', trade: 'Electrical', status: 'Active', email: 'cameron.casson@amteksol.com.au', training: ['Network induction'], tickets: [{ name: 'First Aid', expiry: '2026-07-15', photo: '' }], notes: '' },
  { id: 'S-CL', full_name: 'Connor Larkin', short_name: 'CL', role: 'Projects', trade: 'Projects', status: 'Active', email: 'connor.larkin@amteksol.com.au', training: ['Project systems'], tickets: [], notes: 'Project coordinator.' },
  { id: 'S-DK', full_name: 'Daniel Kelly', short_name: 'DK', role: 'Site Supervisor', trade: 'Management', status: 'Active', email: 'daniel.kelly@amteksol.com.au', training: ['Supervisor induction'], tickets: [{ name: 'Traffic Management', expiry: '2026-11-02', photo: '' }], notes: 'Site supervisor.' },
  { id: 'S-DW', full_name: 'Darcy Whelan', short_name: 'DW', role: 'Site Supervisor', trade: 'Management', status: 'Active', email: 'darcy.whelan@amteksol.com.au', training: ['Supervisor induction'], tickets: [], notes: 'Site supervisor.' },
  { id: 'S-EL', full_name: 'Ethan Lee', short_name: 'EL', role: 'Civil Crew', trade: 'Civil', status: 'Leave', email: 'ethan.lee@amteksol.com.au', training: ['Site induction'], tickets: [], notes: 'On approved leave this week.' },
  { id: 'S-AA', full_name: 'Accounts Amtek', short_name: 'AA', role: 'Project Manager', trade: 'Projects', status: 'Active', email: 'accounts@amteksol.com.au', training: ['Project systems'], tickets: [], notes: 'Demo project manager.' },
  { id: 'S-AH', full_name: 'Ahmed Hamza', short_name: 'AH', role: 'Administrator', trade: 'Administrator', status: 'Active', email: 'ahamza@amteksol.com.au', training: ['Administrator'], tickets: [], notes: 'Current demo user.' }
];

const assets = [
  { id: 'A-PL010', asset_code: 'PL010', display_name: 'Yanmar ViO20 Mini Excavator', asset_type: 'Plant', status: 'Allocated', location: 'Smith St Intersection Upgrade', image: '/equipment/pl010.jpg', registration: 'PL010', service: 'Pre-start current. 250hr service due 2026-06-10.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/pl010.jpg', notes: '' }], audits: [{ title: 'Pre-start checklist', date: today, status: 'Current', notes: 'Completed at depot.' }], services: [{ title: '250hr service', date: '2026-06-10', status: 'Scheduled', notes: 'Monitor hours.' }], rego: [{ title: 'PL010', date: '', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-PL011', asset_code: 'PL011', display_name: 'Kubota U25-3 Excavator', asset_type: 'Plant', status: 'Allocated', location: 'Brown Rd Signal Upgrade', image: '/equipment/pl011.jpg', registration: 'PL011', service: 'Pre-start current.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/pl011.jpg', notes: '' }], audits: [{ title: 'Pre-start checklist', date: today, status: 'Current', notes: '' }], services: [], rego: [{ title: 'PL011', date: '', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-PL016', asset_code: 'PL016', display_name: 'Yanmar ViO80 Excavator', asset_type: 'Plant', status: 'Available', location: 'Depot', image: '/equipment/pl016.jpg', registration: 'PL016', service: 'Pre-start current.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/pl016.jpg', notes: '' }], audits: [{ title: 'Pre-start checklist', date: today, status: 'Current', notes: '' }], services: [], rego: [{ title: 'PL016', date: '', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-PL017', asset_code: 'PL017', display_name: 'Komatsu SK714 Skidsteer', asset_type: 'Plant', status: 'Out of Service', location: 'Workshop', image: '/equipment/pl017.jpg', registration: 'PL017', service: 'Hydraulic leak under repair.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/pl017.jpg', notes: '' }], audits: [], services: [{ title: 'Hydraulic repair', date: today, status: 'In Service', notes: 'Workshop replacing hose and checking fluid loss.' }], rego: [{ title: 'PL017', date: '', status: 'Active', notes: '' }], documents: [], defects: [{ title: 'Hydraulic oil leak', date: today, status: 'Open', severity: 'Critical', notes: 'Unavailable until workshop clears defect.' }] } },
  { id: 'A-HCV011', asset_code: 'HCV011', display_name: 'Isuzu NPR275 Tipper', asset_type: 'Heavy Commercial Vehicle', status: 'Allocated', location: 'Smith St Intersection Upgrade', image: '/equipment/hcv011.jpg', registration: '1HV4VB', service: 'Pre-start current.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/hcv011.jpg', notes: '' }], audits: [{ title: 'Pre-start checklist', date: today, status: 'Current', notes: '' }], services: [], rego: [{ title: '1HV4VB', date: '2026-12-20', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-HCV012', asset_code: 'HCV012', display_name: 'Isuzu FRR500 Crane/Tipper', asset_type: 'Heavy Commercial Vehicle', status: 'Maintenance', location: 'Workshop', image: '/equipment/hcv012.jpg', registration: 'SCV079', service: 'Crane annual inspection booked.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/hcv012.jpg', notes: '' }], audits: [], services: [{ title: 'Crane annual inspection', date: today, status: 'Maintenance', notes: 'Unavailable for scheduling until inspection signed off.' }], rego: [{ title: 'SCV079', date: '2026-10-12', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-HCV013', asset_code: 'HCV013', display_name: 'Hino GHJ1 Tipper', asset_type: 'Heavy Commercial Vehicle', status: 'Available', location: 'Depot', image: '/equipment/hcv013.jpg', registration: 'XV02XA', service: 'Pre-start current.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/hcv013.jpg', notes: '' }], audits: [], services: [], rego: [{ title: 'XV02XA', date: '2027-01-16', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-LCV030', asset_code: 'LCV030', display_name: 'Mitsubishi Fuso615 - Tipper', asset_type: 'Light Commercial Vehicle', status: 'Allocated', location: 'Victoria Rd Pit Renewal', image: '/equipment/lcv030.jpg', registration: '1RF5PL', service: 'Pre-start current.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/lcv030.jpg', notes: '' }], audits: [], services: [], rego: [{ title: '1RF5PL', date: '2026-09-30', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-PL020', asset_code: 'PL020', display_name: 'JLG Scissor Lift', asset_type: 'Plant', status: 'Available', location: 'Depot', image: '/equipment/pl020.jpg', registration: 'PL020', service: 'Pre-start current.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/pl020.jpg', notes: '' }], audits: [], services: [], rego: [{ title: 'PL020', date: '', status: 'Active', notes: '' }], documents: [], defects: [] } },
  { id: 'A-LCV013', asset_code: 'LCV013', display_name: 'Toyota Hiace - Van', asset_type: 'Light Commercial Vehicle', status: 'Out of Service', location: 'Workshop', image: '/equipment/lcv013.jpg', registration: '1IG5CT', service: 'Windscreen replacement pending.', profile: { photos: [{ title: 'Profile photo', date: today, url: '/equipment/lcv013.jpg', notes: '' }], audits: [], services: [{ title: 'Windscreen replacement', date: today, status: 'Repair', notes: 'Booked with supplier.' }], rego: [{ title: '1IG5CT', date: '2026-08-22', status: 'Active', notes: '' }], documents: [], defects: [{ title: 'Cracked windscreen', date: '2026-05-06', status: 'Open', severity: 'Medium', notes: 'Not to be allocated until replaced.' }] } }
];

const crews = [
  { id: 'C-CIV-A', name: 'Civil Crew A', type: 'Civil', period: '2026-05-04 to 2026-05-08', site: 'Smith St Intersection Upgrade', members: ['AZ', 'BM', 'DE'], status: 'Active' },
  { id: 'C-ELEC-B', name: 'Electrical Crew B', type: 'Electrical', period: '2026-05-04 to 2026-05-08', site: 'Brown Rd Signal Upgrade', members: ['AI', 'AK', 'CC'], status: 'Active' },
  { id: 'C-MIX-C', name: 'Mixed Works Crew C', type: 'Mixed', period: '2026-05-07 to 2026-05-08', site: 'Victoria Rd Pit Renewal', members: ['AZ', 'CC', 'DW'], status: 'Standby' }
];

const tasks = [
  { id: 'T-1001-01', job_id: 'J-1001', phase: 'Pre Install', name: 'Survey set-out and DBYD review', status: 'Complete', source: 'quote' },
  { id: 'T-1001-02', job_id: 'J-1001', phase: 'Civil Works', name: 'Open trench excavation to 900mm', status: 'In Progress', source: 'quote' },
  { id: 'T-1001-03', job_id: 'J-1001', phase: 'Civil Works', name: 'Supply and install 100mm orange conduit', status: 'Planned', source: 'quote' },
  { id: 'T-1001-04', job_id: 'J-1001', phase: 'Civil Works', name: 'Install 600 x 600 concrete pit', status: 'Planned', source: 'quote' },
  { id: 'T-1001-05', job_id: 'J-1001', phase: 'Roadworks', name: 'Backfill, compact and make safe', status: 'Planned', source: 'quote' },
  { id: 'T-1002-01', job_id: 'J-1002', phase: 'Pre Install', name: 'Survey set-out and DBYD review', status: 'Complete', source: 'quote' },
  { id: 'T-1002-02', job_id: 'J-1002', phase: 'Civil Works', name: 'Open trench excavation to 900mm', status: 'Complete', source: 'quote' },
  { id: 'T-1002-03', job_id: 'J-1002', phase: 'Civil Works', name: 'Supply and install 63mm orange conduit', status: 'In Progress', source: 'quote' },
  { id: 'T-1002-04', job_id: 'J-1002', phase: 'Electrical / Cable', name: 'Haul and tag ELV signal cable', status: 'Planned', source: 'quote' },
  { id: 'T-1002-05', job_id: 'J-1002', phase: 'Roadworks', name: 'Temporary asphalt reinstatement', status: 'Planned', source: 'quote' },
  { id: 'T-1003-01', job_id: 'J-1003', phase: 'Pre Install', name: 'Survey set-out and DBYD review', status: 'Planned', source: 'quote' },
  { id: 'T-1003-02', job_id: 'J-1003', phase: 'Pre Install', name: 'Install 600 x 600 concrete pit', status: 'Planned', source: 'quote' },
  { id: 'T-1003-03', job_id: 'J-1003', phase: 'Electrical / Cable', name: 'Haul and tag ELV signal cable', status: 'Planned', source: 'quote' }
];

const schedules = [
  { id: 'SCH-1001-MON', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', client: 'Metro Signals Alliance', task: 'Survey set-out and DBYD review', activity_source: 'T-1001-01', date: '2026-05-04', day: 'Mon', status: 'Completed', staff: ['AZ', 'BM'], assets: ['PL010'], crew_id: 'C-CIV-A', crew_name: 'Civil Crew A', pm: 'AA', ss: 'DK', hours: 8 },
  { id: 'SCH-1001-TUE', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', client: 'Metro Signals Alliance', task: 'Open trench excavation to 900mm', activity_source: 'T-1001-02', date: '2026-05-05', day: 'Tue', status: 'Completed', staff: ['AZ', 'BM', 'DE'], assets: ['PL010', 'HCV011'], crew_id: 'C-CIV-A', crew_name: 'Civil Crew A', pm: 'AA', ss: 'DK', hours: 8 },
  { id: 'SCH-1001-WED', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', client: 'Metro Signals Alliance', task: 'Supply and install 100mm orange conduit', activity_source: 'T-1001-03', date: '2026-05-06', day: 'Wed', status: 'In Progress', staff: ['AZ', 'DE'], assets: ['PL010', 'HCV011'], crew_id: 'C-CIV-A', crew_name: 'Civil Crew A', pm: 'AA', ss: 'DK', hours: 8 },
  { id: 'SCH-1001-THU', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', client: 'Metro Signals Alliance', task: 'Install 600 x 600 concrete pit', activity_source: 'T-1001-04', date: '2026-05-07', day: 'Thu', status: 'Confirmed', staff: ['AZ', 'BM', 'DE'], assets: ['PL010', 'HCV011'], crew_id: 'C-CIV-A', crew_name: 'Civil Crew A', pm: 'AA', ss: 'DK', hours: 8 },
  { id: 'SCH-1001-FRI', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', client: 'Metro Signals Alliance', task: 'Backfill, compact and make safe', activity_source: 'T-1001-05', date: '2026-05-08', day: 'Fri', status: 'Planned', staff: ['AZ', 'BM'], assets: ['HCV013'], crew_id: 'C-CIV-A', crew_name: 'Civil Crew A', pm: 'AA', ss: 'DK', hours: 8 },
  { id: 'SCH-1002-MON', job_id: 'J-1002', job_number: 'J-1002', site: 'Brown Rd Signal Upgrade', client: 'Greater West Projects', task: 'Survey set-out and DBYD review', activity_source: 'T-1002-01', date: '2026-05-04', day: 'Mon', status: 'Completed', staff: ['AI', 'AK'], assets: ['PL011'], crew_id: 'C-ELEC-B', crew_name: 'Electrical Crew B', pm: 'AH', ss: 'DW', hours: 8 },
  { id: 'SCH-1002-TUE', job_id: 'J-1002', job_number: 'J-1002', site: 'Brown Rd Signal Upgrade', client: 'Greater West Projects', task: 'Open trench excavation to 900mm', activity_source: 'T-1002-02', date: '2026-05-05', day: 'Tue', status: 'Completed', staff: ['AI', 'AK', 'CC'], assets: ['PL011'], crew_id: 'C-ELEC-B', crew_name: 'Electrical Crew B', pm: 'AH', ss: 'DW', hours: 8 },
  { id: 'SCH-1002-WED', job_id: 'J-1002', job_number: 'J-1002', site: 'Brown Rd Signal Upgrade', client: 'Greater West Projects', task: 'Supply and install 63mm orange conduit', activity_source: 'T-1002-03', date: '2026-05-06', day: 'Wed', status: 'In Progress', staff: ['AI', 'AK', 'CC'], assets: ['PL011'], crew_id: 'C-ELEC-B', crew_name: 'Electrical Crew B', pm: 'AH', ss: 'DW', hours: 8 },
  { id: 'SCH-1002-THU', job_id: 'J-1002', job_number: 'J-1002', site: 'Brown Rd Signal Upgrade', client: 'Greater West Projects', task: 'Haul and tag ELV signal cable', activity_source: 'T-1002-04', date: '2026-05-07', day: 'Thu', status: 'Confirmed', staff: ['AI', 'AK', 'CC'], assets: ['PL011'], crew_id: 'C-ELEC-B', crew_name: 'Electrical Crew B', pm: 'AH', ss: 'DW', hours: 8 },
  { id: 'SCH-1003-THU', job_id: 'J-1003', job_number: 'J-1003', site: 'Victoria Rd Pit Renewal', client: 'VicRoads Electrical', task: 'Install 600 x 600 concrete pit', activity_source: 'T-1003-02', date: '2026-05-07', day: 'Thu', status: 'Planned', staff: ['AZ', 'CC', 'DW'], assets: ['LCV030'], crew_id: 'C-MIX-C', crew_name: 'Mixed Works Crew C', pm: 'AA', ss: 'DW', hours: 8 },
  { id: 'SCH-1003-FRI', job_id: 'J-1003', job_number: 'J-1003', site: 'Victoria Rd Pit Renewal', client: 'VicRoads Electrical', task: 'Haul and tag ELV signal cable', activity_source: 'T-1003-03', date: '2026-05-08', day: 'Fri', status: 'Planned', staff: ['AI', 'CC'], assets: ['PL020'], crew_id: 'C-MIX-C', crew_name: 'Mixed Works Crew C', pm: 'AA', ss: 'DW', hours: 8 }
];

const actions = [
  { id: 'ACT-1001-PS1', workflow_type: 'Pre-start', title: 'Pre-start complete - PL010', schedule_id: 'SCH-1001-THU', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', asset_code: 'PL010', staff_code: 'AZ', owner: 'AZ', status: 'Complete', priority: 'Normal', notes: 'Pre-start checked before mobilisation.', created_at: '2026-05-07T07:05:00.000Z', live_feed: true },
  { id: 'ACT-1001-START', workflow_type: 'On Site Commencement', title: 'Crew commenced works on site', schedule_id: 'SCH-1001-THU', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', owner: 'DK', status: 'In Progress', priority: 'Normal', notes: 'Civil crew commenced pit installation.', created_at: '2026-05-07T07:35:00.000Z', live_feed: true },
  { id: 'ACT-1002-PS1', workflow_type: 'Pre-start', title: 'Pre-start complete - PL011', schedule_id: 'SCH-1002-THU', job_id: 'J-1002', job_number: 'J-1002', site: 'Brown Rd Signal Upgrade', asset_code: 'PL011', staff_code: 'AI', owner: 'AI', status: 'Complete', priority: 'Normal', notes: 'Excavator checked and ready.', created_at: '2026-05-07T07:10:00.000Z', live_feed: true },
  { id: 'ACT-1002-START', workflow_type: 'On Site Commencement', title: 'Electrical crew commenced cable works', schedule_id: 'SCH-1002-THU', job_id: 'J-1002', job_number: 'J-1002', site: 'Brown Rd Signal Upgrade', owner: 'DW', status: 'In Progress', priority: 'Normal', notes: 'Cable haul underway.', created_at: '2026-05-07T07:45:00.000Z', live_feed: true },
  { id: 'ACT-DEF-PL017', workflow_type: 'Defect', title: 'Hydraulic oil leak - PL017', job_id: '', job_number: '', site: 'Workshop', asset_code: 'PL017', owner: 'DK', status: 'Open', priority: 'Critical', notes: 'Asset locked out until hose replacement and workshop sign-off.', created_at: '2026-05-07T06:50:00.000Z', live_feed: true },
  { id: 'ACT-DEF-LCV013', workflow_type: 'Defect', title: 'Cracked windscreen - LCV013', job_id: '', job_number: '', site: 'Workshop', asset_code: 'LCV013', owner: 'DW', status: 'Open', priority: 'Medium', notes: 'Do not allocate van until replacement completed.', created_at: '2026-05-06T14:00:00.000Z', live_feed: true }
];

const materials = jobs.flatMap(job => {
  const quote = quotes.find(q => q.id === job.quote_id);
  return (quote.items || []).map((item, ix) => ({ id: `M-${job.job_number}-${ix + 1}`, job_id: job.id, quote_id: quote.id, code: item.code, item: item.description.replace(`${item.code} - `, ''), qty: item.qty, unit: item.unit, rate: item.rate, value: item.total, category: item.category || 'Quote', status: ix < 2 ? 'PO Raised' : 'Required', po_supplier: ix < 2 ? 'Reece Civil' : '', updated_at: now }));
});

const purchaseOrders = [
  { id: 'PO-1001-01', supplier: 'Reece Civil', job_id: 'J-1001', job_number: 'J-1001', description: 'Conduit and pit materials from Smith St BOQ.', value: 7257.6, status: 'Raised', date: '2026-05-05' },
  { id: 'PO-1002-01', supplier: 'CNW Electrical', job_id: 'J-1002', job_number: 'J-1002', description: 'Cable and consumables from Brown Rd BOQ.', value: 2246.4, status: 'Awaiting Delivery', date: '2026-05-06' },
  { id: 'PO-1003-01', supplier: 'Boral Asphalt', job_id: 'J-1003', job_number: 'J-1003', description: 'Temporary reinstatement allowance.', value: 1209.6, status: 'Draft', date: today }
];

const claims = [
  { id: 'CLM-1001-01', job_id: 'J-1001', job_number: 'J-1001', site: 'Smith St Intersection Upgrade', description: 'May progress claim - completed set-out and excavation', value: 3466.8, status: 'Draft', date: today, items: ['T-1001-01', 'T-1001-02'] },
  { id: 'CLM-1002-01', job_id: 'J-1002', job_number: 'J-1002', site: 'Brown Rd Signal Upgrade', description: 'May progress claim - completed trench and conduit works', value: 5914.8, status: 'Ready for review', date: today, items: ['T-1002-01', 'T-1002-02', 'T-1002-03'] }
];

const timesheets = schedules.flatMap(s => (s.staff || []).map(code => ({ id: `TS-${s.id}-${code}`, staff: code, staff_code: code, job_id: s.job_id, job_number: s.job_number, site: s.site, day: s.day, date: s.date, hours: s.hours || 8, status: /complete|progress|confirmed/i.test(s.status) ? 'Auto generated from schedule' : 'Planned' })));

const photos = [
  { id: 'PHO-1001-01', job_id: 'J-1001', title: 'Pre works - Smith St set-out', category: 'Pre works', url: '', status: 'Filed', site: 'Smith St Intersection Upgrade', client: 'Metro Signals Alliance' },
  { id: 'PHO-1001-02', job_id: 'J-1001', title: 'Construction works - pit excavation', category: 'Construction works', url: '', status: 'Filed', site: 'Smith St Intersection Upgrade', client: 'Metro Signals Alliance' },
  { id: 'PHO-1002-01', job_id: 'J-1002', title: 'Construction works - conduit installed', category: 'Construction works', url: '', status: 'Filed', site: 'Brown Rd Signal Upgrade', client: 'Greater West Projects' }
];

const permits = [
  { id: 'PER-1001-01', job_id: 'J-1001', permit: 'Road opening permit', type: 'Council', status: 'Approved', date: '2026-05-03' },
  { id: 'PER-1002-01', job_id: 'J-1002', permit: 'Electrical isolation permit', type: 'Network', status: 'Required', date: '2026-05-08' },
  { id: 'PER-1003-01', job_id: 'J-1003', permit: 'Traffic management plan', type: 'TMP', status: 'Submitted', date: today }
];

const risks = [
  { id: 'RSK-1001-01', job_id: 'J-1001', risk: 'Service conflict at pit location', severity: 'Medium', status: 'Open' },
  { id: 'RSK-1002-01', job_id: 'J-1002', risk: 'Cable haul delayed if isolation permit not returned', severity: 'High', status: 'Open' }
];

const suppliers = [
  { id: 'SUP-001', name: 'Reece Civil', contact: 'Civil Desk', phone: '1300 000 111' },
  { id: 'SUP-002', name: 'CNW Electrical', contact: 'Trade Counter', phone: '1300 000 222' },
  { id: 'SUP-003', name: 'Boral Asphalt', contact: 'Dispatch', phone: '1300 000 333' },
  { id: 'SUP-004', name: 'Coates Hire', contact: 'Hire Desk', phone: '1300 000 444' }
];

const clientUpdates = [
  { id: 'CU-1001-01', client: 'Metro Signals Alliance', subject: 'Smith St civil works commenced', status: 'Sent', job_id: 'J-1001', date: today },
  { id: 'CU-1002-01', client: 'Greater West Projects', subject: 'Brown Rd cable haul underway', status: 'Draft', job_id: 'J-1002', date: today }
];

const reports = [
  { id: 'REP-1001-01', title: 'Supervisor daily summary - Smith St', type: 'Supervisor', status: 'Draft', job_id: 'J-1001' },
  { id: 'REP-1002-01', title: 'Supervisor daily summary - Brown Rd', type: 'Supervisor', status: 'Draft', job_id: 'J-1002' }
];

const empty = [];
write('quotes', quotes);
write('jobs', jobs);
write('tasks', tasks);
write('schedules', schedules);
write('staff', staff);
write('assets', assets);
write('crews', crews);
write('materials', materials);
write('purchaseOrders', purchaseOrders);
write('claims', claims);
write('actions', actions);
write('timesheets', timesheets);
write('photos', photos);
write('permits', permits);
write('risks', risks);
write('suppliers', suppliers);
write('clientUpdates', clientUpdates);
write('reports', reports);
write('variations', empty);
write('diaries', empty);
write('documents', empty);
write('rfis', empty);
write('data', { controls: { defaultLabourRate: 95, defaultMarginPct: 0.15, defaultContingencyPct: 0.05 }, rateLibrary });
write('rateLibrary', rateLibrary);

console.log(`Seeded AMTEK demo data: ${jobs.length} jobs, ${quotes.length} quotes, ${schedules.length} schedule rows, ${assets.length} keyed assets.`);
