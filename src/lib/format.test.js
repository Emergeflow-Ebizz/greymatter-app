import { SPECIALIZATIONS, specialistTitle } from './format';

test('every specialization reads as the doctor’s title', () => {
  expect(specialistTitle('Cardiology')).toBe('Cardiologist');
  expect(specialistTitle('Obstetrics & Gynaecology (OB-GYN)')).toBe('Obstetrician & Gynaecologist');
  expect(specialistTitle('ENT')).toBe('ENT Specialist');
  expect(specialistTitle('Dentistry')).toBe('Dentist');
  SPECIALIZATIONS.forEach((s) => expect(specialistTitle(s)).not.toBe(s));
});

test('other specialties fall back sensibly', () => {
  expect(specialistTitle('Neurology')).toBe('Neurologist');
  expect(specialistTitle('Sports medicine')).toBe('Sports medicine');
  expect(specialistTitle('')).toBe('');
  expect(specialistTitle(null)).toBe('');
});
