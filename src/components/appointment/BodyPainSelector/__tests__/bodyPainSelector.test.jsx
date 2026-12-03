import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { appointmentService } from '@/features/appointments/appointmentService';
import { render, renderWithProviders, screen } from '@/test/testUtils';
import userEvent from '@testing-library/user-event';
import { getAnatomy } from '../anatomy';
import BodyPainSelector from '../BodyPainSelector';
import {
  BODY_GENDERS,
  BODY_PARTS,
  BODY_PART_CODES,
  BODY_VIEWS,
  formatBodyPart,
  sortPainAreas,
  toPainArea,
} from '../bodyParts.config';

const REQUIRED_CODES = [
  'head',
  'forehead',
  'face',
  'left_ear',
  'right_ear',
  'neck',
  'left_shoulder',
  'right_shoulder',
  'chest',
  'upper_back',
  'lower_back',
  'abdomen',
  'lumbar',
  'pelvis',
  'left_arm',
  'right_arm',
  'left_elbow',
  'right_elbow',
  'left_forearm',
  'right_forearm',
  'left_wrist',
  'right_wrist',
  'left_hand',
  'right_hand',
  'left_fingers',
  'right_fingers',
  'left_hip',
  'right_hip',
  'left_thigh',
  'right_thigh',
  'left_knee',
  'right_knee',
  'left_shin',
  'right_shin',
  'left_calf',
  'right_calf',
  'left_ankle',
  'right_ankle',
  'left_foot',
  'right_foot',
  'left_toes',
  'right_toes',
];

describe('body part configuration', () => {
  it('defines every required anatomical region exactly once', () => {
    expect([...BODY_PART_CODES].sort()).toEqual([...REQUIRED_CODES].sort());
  });

  it('names regions with their side and derives the stored shape', () => {
    expect(formatBodyPart('right_knee')).toBe('Knee - Right');
    expect(formatBodyPart('lumbar')).toBe('Lumbar');
    expect(toPainArea({ code: 'left_ankle', view: 'front' })).toEqual({
      code: 'left_ankle',
      name: 'Ankle - Left',
      view: 'front',
      side: 'left',
    });
  });

  it('sorts areas head to toe', () => {
    const sorted = sortPainAreas([
      { code: 'right_ankle' },
      { code: 'lumbar' },
      { code: 'head' },
    ]).map((area) => area.code);
    expect(sorted).toEqual(['head', 'lumbar', 'right_ankle']);
  });
});

describe('anatomy geometry', () => {
  it.each(Object.values(BODY_GENDERS).flatMap((g) => Object.values(BODY_VIEWS).map((v) => [g, v])))(
    'draws every %s %s region that belongs to that view',
    (gender, view) => {
      const anatomy = getAnatomy(gender, view);
      const drawn = anatomy.regions.map((region) => region.code).sort();
      const expected = Object.values(BODY_PARTS)
        .filter((part) => part.views.includes(view))
        .map((part) => part.code)
        .sort();
      expect(drawn).toEqual(expected);
      expect(anatomy.silhouette).toMatch(/^M.+Z$/);
      anatomy.regions.forEach((region) => expect(region.d).toMatch(/^M[\d. L-]+Z$/));
    },
  );

  it('shows the patient right on the viewer left from the front, mirrored from the back', () => {
    const centreX = (gender, view, code) => {
      const { regions } = getAnatomy(gender, view);
      const xs = [
        ...regions.find((region) => region.code === code).d.matchAll(/(\d+(?:\.\d+)?) \d/g),
      ].map((match) => Number(match[1]));
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    };
    expect(centreX('male', 'front', 'right_knee')).toBeLessThan(120);
    expect(centreX('male', 'back', 'right_knee')).toBeGreaterThan(120);
  });
});

describe('BodyPainSelector', () => {
  const Harness = () => {
    const [value, setValue] = useState([]);
    const [gender, setGender] = useState('female');
    return (
      <>
        <BodyPainSelector
          value={value}
          onChange={setValue}
          gender={gender}
          onGenderChange={setGender}
        />
        <output data-testid="value">{JSON.stringify(value)}</output>
      </>
    );
  };

  it('records the view an area was picked on and never duplicates a code', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole('checkbox', { name: 'Shoulder - Left' }));
    await user.click(screen.getByRole('radio', { name: /^Back/ }));
    // the same shoulder from the back is already selected: clicking it removes it
    expect(screen.getByRole('checkbox', { name: 'Shoulder - Left' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await user.click(screen.getByRole('checkbox', { name: 'Upper Back' }));

    expect(JSON.parse(screen.getByTestId('value').textContent)).toEqual([
      { code: 'left_shoulder', view: 'front' },
      { code: 'upper_back', view: 'back' },
    ]);
    // per-view counts on the toggle
    expect(screen.getByRole('radio', { name: /^Front/ }).closest('label')).toHaveTextContent('1');

    await user.click(screen.getByRole('checkbox', { name: 'Shoulder - Left' }));
    expect(JSON.parse(screen.getByTestId('value').textContent)).toEqual([
      { code: 'upper_back', view: 'back' },
    ]);
  });

  it('only offers front-only and back-only regions on their own view', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole('checkbox', { name: 'Shin - Right' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Calf - Right' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /^Back/ }));
    expect(screen.getByRole('checkbox', { name: 'Calf - Right' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Shin - Right' })).not.toBeInTheDocument();
  });
});

describe('appointment API: pain areas', () => {
  // an authenticated store wires the API client's session token
  beforeEach(() => {
    renderWithProviders(<div />);
  });

  const base = () => {
    const appointment = db.appointments.find((item) => item.status === 'completed');
    return {
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      date: new Date(Date.now() + 400 * 24 * 60 * 60 * 1000).toISOString(),
      duration: 30,
      type: 'Consultation',
      reason: 'Pain review',
    };
  };

  it('rejects unknown codes, duplicates and invalid choices', async () => {
    await expect(
      appointmentService.create({
        ...base(),
        painAreas: [
          { code: 'tail', view: 'front' },
          { code: 'neck', view: 'side' },
        ],
        painSeverity: 'unbearable',
      }),
    ).rejects.toMatchObject({ status: 422 });

    await expect(
      appointmentService.create({
        ...base(),
        painAreas: [
          { code: 'neck', view: 'front' },
          { code: 'neck', view: 'back' },
        ],
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('stores name and side derived on the server', async () => {
    const created = await appointmentService.create({
      ...base(),
      bodyGender: 'female',
      painAreas: [{ code: 'right_wrist', view: 'front', name: 'Spoofed', side: 'left' }],
      painSeverity: 'mild',
    });
    const record = created.data ?? created;
    expect(record.painAreas).toEqual([
      { code: 'right_wrist', name: 'Wrist - Right', view: 'front', side: 'right' },
    ]);
    expect(record.bodyGender).toBe('female');
  });
});
