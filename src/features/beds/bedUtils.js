import { BED_STATUS } from '@/constants/status';

const byNumber = (a, b) => a.localeCompare(b, undefined, { numeric: true });

/**
 * Group a flat bed list into wards -> rooms for the bed map.
 * @returns {Array<{ key: string, name: string, departmentName: string, total: number, available: number,
 *   rooms: Array<{ key: string, beds: Array<object> }> }>}
 */
export const groupBedsByWard = (beds = []) => {
  const wards = new Map();
  beds.forEach((bed) => {
    if (!wards.has(bed.wardKey)) {
      wards.set(bed.wardKey, {
        key: bed.wardKey,
        name: bed.ward,
        departmentName: bed.departmentName,
        rooms: new Map(),
      });
    }
    const ward = wards.get(bed.wardKey);
    if (!ward.rooms.has(bed.room)) ward.rooms.set(bed.room, []);
    ward.rooms.get(bed.room).push(bed);
  });

  return [...wards.values()]
    .map((ward) => {
      const rooms = [...ward.rooms.entries()]
        .sort(([a], [b]) => byNumber(a, b))
        .map(([key, roomBeds]) => ({
          key,
          beds: [...roomBeds].sort((a, b) => byNumber(a.number, b.number)),
        }));
      const wardBeds = rooms.flatMap((room) => room.beds);
      return {
        key: ward.key,
        name: ward.name,
        departmentName: ward.departmentName,
        rooms,
        total: wardBeds.length,
        available: wardBeds.filter((bed) => bed.status === BED_STATUS.AVAILABLE).length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
};

/** Admission-shaped object for the discharge/transfer modals, built from an occupied bed. */
export const admissionFromBed = (bed) =>
  bed?.admission
    ? {
        id: bed.admission.id,
        patientId: bed.patientId,
        patientName: bed.patientName,
        departmentId: bed.departmentId,
        departmentName: bed.departmentName,
        bedId: bed.id,
        bedNumber: bed.number,
        doctorName: bed.admission.doctorName,
        admittedAt: bed.admission.admittedAt,
      }
    : null;

export const bedTileLabel = (bed, statusLabel) =>
  [
    `Bed ${bed.number}`,
    statusLabel,
    bed.patientName ? `patient ${bed.patientName}` : bed.type,
  ].join(', ');
