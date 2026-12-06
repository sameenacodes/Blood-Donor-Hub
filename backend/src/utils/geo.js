export const COMPATIBLE_DONORS = {'A+':['A+','A-','O+','O-'],'A-':['A-','O-'],'B+':['B+','B-','O+','O-'],'B-':['B-','O-'],'AB+':['A+','A-','B+','B-','AB+','AB-','O+','O-'],'AB-':['A-','B-','AB-','O-'],'O+':['O+','O-'],'O-':['O-']};
// Initial filter only. Final cross-matching must be done by medical professionals.
export const canDonate = (donor, patient) => (COMPATIBLE_DONORS[patient] || []).includes(donor);
export function haversineKm(lat1, lon1, lat2, lon2) {
  const r = d => d * Math.PI / 180, R = 6371;
  const a = Math.sin(r(lat2-lat1)/2)**2 + Math.cos(r(lat1))*Math.cos(r(lat2))*Math.sin(r(lon2-lon1)/2)**2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
