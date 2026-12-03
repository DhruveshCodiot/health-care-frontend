import { STOCK_STATUS } from '@/constants/status';
import { db } from '../db';
import { createRandom, daysFromNow, toDateOnly } from '../random';

/**
 * Pharmacy: suppliers, medicine inventory and prescriptions. Registered on `db` so other
 * mock modules (dashboard, reports) can read the same collections.
 */
const rnd = createRandom(9020);

const DAY_MS = 24 * 60 * 60 * 1000;
export const EXPIRY_WARNING_DAYS = 90;

export const PRESCRIPTION_STATUSES = ['pending', 'dispensed', 'cancelled'];

export const suppliers = [
  ['MedSource Distributors', 'Karen Wells', 'Springfield', 'IL'],
  ['Apex Pharma Supply', 'Daniel Ortiz', 'Riverside', 'CA'],
  ['HealthLine Wholesale', 'Priya Raman', 'Franklin', 'TN'],
  ['CareChem Logistics', 'Tom Becker', 'Madison', 'WI'],
  ['Northwind Medical', 'Lucy Hart', 'Salem', 'OR'],
  ['Unity Generics', 'Omar Haddad', 'Georgetown', 'TX'],
  ['BioPlus Pharmaceuticals', 'Emily Zhao', 'Bristol', 'CT'],
  ['Summit Healthcare Supplies', 'Mark Allen', 'Clinton', 'MA'],
].map(([name, contactPerson, city, state], index) => ({
  id: `SUP-${101 + index}`,
  name,
  contactPerson,
  email: `orders@${name.toLowerCase().replace(/[^a-z]+/g, '')}.example.com`,
  phone: `+1 ${rnd.int(201, 989)} ${rnd.int(200, 999)} ${String(rnd.int(0, 9999)).padStart(4, '0')}`,
  city: `${city}, ${state}`,
  leadTimeDays: rnd.int(2, 10),
  rating: rnd.float(3.6, 5, 1),
  status: index === 7 ? 'inactive' : 'active',
  createdAt: daysFromNow(-rnd.int(300, 2000)),
}));

/** [name, generic, category, form, strength, unit price] */
const CATALOG = [
  ['Amoxil', 'Amoxicillin', 'Antibiotic', 'Capsule', '500 mg', 0.45],
  ['Augmentin', 'Amoxicillin + Clavulanate', 'Antibiotic', 'Tablet', '625 mg', 1.2],
  ['Zithromax', 'Azithromycin', 'Antibiotic', 'Tablet', '500 mg', 2.1],
  ['Cipro', 'Ciprofloxacin', 'Antibiotic', 'Tablet', '500 mg', 0.6],
  ['Rocephin', 'Ceftriaxone', 'Antibiotic', 'Injection', '1 g', 6.5],
  ['Flagyl', 'Metronidazole', 'Antibiotic', 'Tablet', '400 mg', 0.3],
  ['Tylenol', 'Paracetamol', 'Analgesic', 'Tablet', '500 mg', 0.08],
  ['Brufen', 'Ibuprofen', 'Analgesic', 'Tablet', '400 mg', 0.12],
  ['Voltaren', 'Diclofenac', 'Analgesic', 'Injection', '75 mg', 1.8],
  ['Tramal', 'Tramadol', 'Analgesic', 'Capsule', '50 mg', 0.55],
  ['Morphine Sulfate', 'Morphine', 'Analgesic', 'Injection', '10 mg', 4.2],
  ['Lipitor', 'Atorvastatin', 'Cardiovascular', 'Tablet', '20 mg', 0.9],
  ['Norvasc', 'Amlodipine', 'Cardiovascular', 'Tablet', '5 mg', 0.25],
  ['Lopressor', 'Metoprolol', 'Cardiovascular', 'Tablet', '50 mg', 0.3],
  ['Plavix', 'Clopidogrel', 'Cardiovascular', 'Tablet', '75 mg', 1.1],
  ['Lasix', 'Furosemide', 'Cardiovascular', 'Injection', '20 mg', 1.4],
  ['Ecosprin', 'Aspirin', 'Cardiovascular', 'Tablet', '75 mg', 0.05],
  ['Heparin', 'Heparin Sodium', 'Cardiovascular', 'Injection', '5000 IU', 5.6],
  ['Glucophage', 'Metformin', 'Antidiabetic', 'Tablet', '500 mg', 0.1],
  ['Amaryl', 'Glimepiride', 'Antidiabetic', 'Tablet', '2 mg', 0.35],
  ['Lantus', 'Insulin Glargine', 'Antidiabetic', 'Injection', '100 IU/ml', 28.5],
  ['Actrapid', 'Insulin Regular', 'Antidiabetic', 'Injection', '100 IU/ml', 18.75],
  ['Ventolin', 'Salbutamol', 'Respiratory', 'Inhaler', '100 mcg', 7.9],
  ['Seretide', 'Fluticasone + Salmeterol', 'Respiratory', 'Inhaler', '250/50 mcg', 24.0],
  ['Montair', 'Montelukast', 'Respiratory', 'Tablet', '10 mg', 0.65],
  ['Benadryl', 'Diphenhydramine', 'Respiratory', 'Syrup', '12.5 mg/5 ml', 3.4],
  ['Nexium', 'Esomeprazole', 'Gastrointestinal', 'Capsule', '40 mg', 0.95],
  ['Zantac', 'Ranitidine', 'Gastrointestinal', 'Tablet', '150 mg', 0.2],
  ['Zofran', 'Ondansetron', 'Gastrointestinal', 'Injection', '4 mg', 2.3],
  ['Duphalac', 'Lactulose', 'Gastrointestinal', 'Syrup', '10 g/15 ml', 6.1],
  ['Cetzine', 'Cetirizine', 'Antihistamine', 'Tablet', '10 mg', 0.07],
  ['Allegra', 'Fexofenadine', 'Antihistamine', 'Tablet', '120 mg', 0.4],
  ['Keppra', 'Levetiracetam', 'Neurology', 'Tablet', '500 mg', 1.35],
  ['Epilim', 'Sodium Valproate', 'Neurology', 'Tablet', '200 mg', 0.5],
  ['Lyrica', 'Pregabalin', 'Neurology', 'Capsule', '75 mg', 0.85],
  ['Xylocaine', 'Lidocaine', 'Anesthetic', 'Injection', '2%', 3.25],
  ['Diprivan', 'Propofol', 'Anesthetic', 'Injection', '10 mg/ml', 9.8],
  ['Shelcal', 'Calcium + Vitamin D3', 'Vitamin & Supplement', 'Tablet', '500 mg', 0.15],
  ['Neurobion', 'Vitamin B Complex', 'Vitamin & Supplement', 'Tablet', '—', 0.12],
  ['Ferrous', 'Ferrous Sulfate', 'Vitamin & Supplement', 'Tablet', '200 mg', 0.06],
  ['Betadine', 'Povidone-Iodine', 'Dermatology', 'Ointment', '5%', 4.5],
  ['Fucidin', 'Fusidic Acid', 'Dermatology', 'Ointment', '2%', 6.9],
  ['Moxiflox', 'Moxifloxacin', 'Ophthalmic', 'Drops', '0.5%', 5.2],
  ['Tobrex', 'Tobramycin', 'Ophthalmic', 'Drops', '0.3%', 4.8],
  ['Normal Saline', 'Sodium Chloride', 'IV Fluid', 'Injection', '0.9% 500 ml', 1.9],
  ['Ringer Lactate', 'Compound Sodium Lactate', 'IV Fluid', 'Injection', '500 ml', 2.2],
];

const MANUFACTURERS = [
  'Pfizer',
  'GSK',
  'Novartis',
  'Sanofi',
  'Cipla',
  'Sun Pharma',
  'Abbott',
  'Teva',
  'Merck',
];

const expiryFor = (index) => {
  if (index % 11 === 3) return toDateOnly(daysFromNow(-rnd.int(3, 75))); // expired
  if (index % 7 === 2) return toDateOnly(daysFromNow(rnd.int(10, EXPIRY_WARNING_DAYS - 5))); // expiring soon
  return toDateOnly(daysFromNow(rnd.int(140, 900)));
};

const stockFor = (index, reorderLevel) => {
  if (index % 13 === 5) return 0;
  if (index % 5 === 1) return rnd.int(Math.round(reorderLevel * 0.2), reorderLevel);
  return rnd.int(reorderLevel + 20, reorderLevel * 8);
};

/** Stock status precedence: expired > out of stock > low stock > expiring soon > in stock. */
export const computeStockStatus = (medicine, now = Date.now()) => {
  const expiry = new Date(medicine.expiryDate).getTime();
  if (expiry < now) return STOCK_STATUS.EXPIRED;
  if (Number(medicine.stock) <= 0) return STOCK_STATUS.OUT_OF_STOCK;
  if (Number(medicine.stock) <= Number(medicine.reorderLevel)) return STOCK_STATUS.LOW_STOCK;
  if (expiry - now <= EXPIRY_WARNING_DAYS * DAY_MS) return STOCK_STATUS.EXPIRING_SOON;
  return STOCK_STATUS.IN_STOCK;
};

export const decorateMedicine = (medicine, now = Date.now()) => {
  const expiry = new Date(medicine.expiryDate).getTime();
  return {
    ...medicine,
    stockStatus: computeStockStatus(medicine, now),
    isLowStock: Number(medicine.stock) <= Number(medicine.reorderLevel),
    isExpired: expiry < now,
    isExpiringSoon: expiry >= now && expiry - now <= EXPIRY_WARNING_DAYS * DAY_MS,
    stockValue: Math.round(Number(medicine.stock) * Number(medicine.unitPrice) * 100) / 100,
  };
};

export const medicines = CATALOG.map(
  ([name, genericName, category, form, strength, unitPrice], index) => {
    const reorderLevel = rnd.pick([50, 100, 150, 200, 300]);
    const supplier = rnd.pick(suppliers.filter((item) => item.status === 'active'));
    return {
      id: `MED-${1001 + index}`,
      name,
      genericName,
      category,
      form,
      strength,
      manufacturer: rnd.pick(MANUFACTURERS),
      supplierId: supplier.id,
      supplierName: supplier.name,
      batchNumber: `B${rnd.int(10, 99)}${String.fromCharCode(65 + rnd.int(0, 25))}${rnd.int(1000, 9999)}`,
      stock: stockFor(index, reorderLevel),
      reorderLevel,
      unitPrice,
      expiryDate: expiryFor(index),
      location: `Rack ${String.fromCharCode(65 + (index % 6))}-${rnd.int(1, 12)}`,
      requiresPrescription: !['Vitamin & Supplement', 'Antihistamine'].includes(category),
      createdAt: daysFromNow(-rnd.int(60, 900)),
      updatedAt: daysFromNow(-rnd.int(0, 30)),
    };
  },
);

const DOSAGE = {
  Tablet: ['1 tablet', '2 tablets', '½ tablet'],
  Capsule: ['1 capsule', '2 capsules'],
  Syrup: ['5 ml', '10 ml'],
  Injection: ['1 vial IV', '1 ampoule IM', 'As per protocol'],
  Inhaler: ['2 puffs'],
  Ointment: ['Apply thin layer'],
  Drops: ['1 drop', '2 drops'],
};
const FREQUENCIES = [
  ['Once daily', 1],
  ['Twice daily', 2],
  ['Three times daily', 3],
  ['Every 6 hours', 4],
  ['At bedtime', 1],
];

const prescriptionItem = (medicine) => {
  const [frequency, perDay] = rnd.pick(FREQUENCIES);
  const durationDays = rnd.pick([3, 5, 7, 10, 14, 30]);
  const continuous = ['Tablet', 'Capsule'].includes(medicine.form);
  return {
    medicineId: medicine.id,
    medicineName: `${medicine.name} ${medicine.strength === '—' ? '' : medicine.strength}`.trim(),
    dosage: rnd.pick(DOSAGE[medicine.form] ?? ['As directed']),
    frequency,
    durationDays,
    quantity: continuous ? perDay * durationDays : rnd.int(1, 4),
  };
};

/** Seeded "today" timestamps must not be later than the current time. */
const notInFuture = (iso) =>
  new Date(iso) > new Date() ? new Date(Date.now() - rnd.int(5, 120) * 60000).toISOString() : iso;

const NOTES = [
  'Take after meals.',
  'Avoid alcohol.',
  'Complete the full course.',
  'Review if symptoms persist.',
  '',
];

export const prescriptions = Array.from({ length: 96 }, (_, index) => {
  const patient = rnd.pick(db.patients);
  const doctor = db.doctors.find((item) => item.id === patient.doctorId) ?? rnd.pick(db.doctors);
  const dayOffset = index < 14 ? 0 : -rnd.int(1, 30);
  const prescribedAt = notInFuture(
    daysFromNow(dayOffset, rnd.int(8, 18), rnd.pick([0, 10, 20, 30, 40, 50])),
  );
  const items = rnd.sample(medicines, rnd.int(1, 4)).map(prescriptionItem);
  const status =
    dayOffset === 0
      ? rnd.weighted([
          ['pending', 6],
          ['dispensed', 3],
          ['cancelled', 0.3],
        ])
      : rnd.weighted([
          ['dispensed', 8],
          ['pending', 0.6],
          ['cancelled', 0.6],
        ]);
  return {
    patientId: patient.id,
    patientName: patient.name,
    doctorId: doctor.id,
    doctorName: doctor.name,
    departmentName: doctor.departmentName,
    items,
    itemsCount: items.length,
    notes: rnd.pick(NOTES),
    prescribedAt,
    status,
    dispensedAt:
      status === 'dispensed'
        ? new Date(new Date(prescribedAt).getTime() + rnd.int(10, 240) * 60000).toISOString()
        : null,
    dispensedBy: status === 'dispensed' ? 'Pharmacy Desk' : null,
  };
})
  .sort((a, b) => new Date(a.prescribedAt) - new Date(b.prescribedAt))
  .map((prescription, index) => ({
    id: `RX-${20001 + index}`,
    ...prescription,
    totalAmount:
      Math.round(
        prescription.items.reduce((sum, item) => {
          const medicine = medicines.find((med) => med.id === item.medicineId);
          return sum + item.quantity * (medicine?.unitPrice ?? 0);
        }, 0) * 100,
      ) / 100,
    createdAt: prescription.prescribedAt,
  }))
  .reverse();

db.suppliers = suppliers;
db.medicines = medicines;
db.prescriptions = prescriptions;
