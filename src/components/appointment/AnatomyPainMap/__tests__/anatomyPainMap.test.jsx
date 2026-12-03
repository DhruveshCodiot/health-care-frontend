import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { act, fireEvent, render, screen } from '@/test/testUtils';
import { BODY_GENDERS, BODY_PARTS, BODY_VIEWS } from '../../BodyPainSelector/bodyParts.config';
import { getMuscleAnatomy } from '../muscleAnatomy';
import AnatomyPainSelector from '../AnatomyPainSelector';
import AnatomyPainSummary from '../AnatomyPainSummary';

const Harness = ({ initial = [], onChangeSpy }) => {
  const [value, setValue] = useState(initial);
  const [gender, setGender] = useState(BODY_GENDERS.MALE);
  return (
    <AnatomyPainSelector
      gender={gender}
      onGenderChange={setGender}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChangeSpy?.(next);
      }}
    />
  );
};

describe('muscle anatomy geometry', () => {
  it('draws every region code that belongs to each view, once, for both figures', () => {
    const combos = Object.values(BODY_GENDERS).flatMap((gender) =>
      Object.values(BODY_VIEWS).map((view) => [gender, view]),
    );
    combos.forEach(([gender, view]) => {
      const { regions, silhouette, seams, hair } = getMuscleAnatomy(gender, view);
      expect(hair.behind.length).toBeGreaterThan(0);
      const expected = Object.values(BODY_PARTS)
        .filter((part) => part.views.includes(view))
        .map((part) => part.code)
        .sort();
      expect(regions.map((region) => region.code).sort()).toEqual(expected);
      regions.forEach((region) => expect(region.d).toMatch(/^M[\d.]+ [\d.]+L.*Z$/));
      expect(silhouette).toMatch(/^M.*Z$/);
      expect(seams.length).toBeGreaterThan(10);
    });
  });

  it('draws two different bodies: muscle lines on the male figure, a ponytail on the female one', () => {
    const male = getMuscleAnatomy(BODY_GENDERS.MALE, BODY_VIEWS.FRONT);
    const female = getMuscleAnatomy(BODY_GENDERS.FEMALE, BODY_VIEWS.FRONT);
    expect(female.silhouette).not.toBe(male.silhouette);
    expect(male.seams.length).toBeGreaterThan(female.seams.length);
    expect(female.hair.behind.length).toBeGreaterThan(male.hair.behind.length);
    expect(getMuscleAnatomy(BODY_GENDERS.FEMALE, BODY_VIEWS.BACK).hair.over).toHaveLength(1);
    // unknown values fall back to the male figure
    expect(getMuscleAnatomy('unknown', BODY_VIEWS.FRONT)).toBe(male);
  });
});

describe('AnatomyPainSelector', () => {
  it('shows the front and back together, and switches between the male and female body', async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ code: 'chest', view: 'front' }]} />);
    expect(screen.getByRole('radio', { name: 'Male' })).toBeChecked();
    expect(screen.getByRole('group', { name: /^Front of the male body/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^Back of the male body/ })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Female' }));
    expect(screen.getByRole('group', { name: /^Front of the female body/ })).toBeInTheDocument();
    // the selection is kept
    expect(screen.getByRole('checkbox', { name: 'Chest' })).toHaveAttribute('aria-checked', 'true');
  });

  it('records the figure an area was picked on and mirrors it on the other figure', async () => {
    const user = userEvent.setup();
    const changes = [];
    render(<Harness onChangeSpy={(next) => changes.push(next)} />);

    await user.click(screen.getByRole('checkbox', { name: 'Knee - Left (back)' }));
    expect(changes.at(-1)).toEqual([{ code: 'left_knee', view: 'back' }]);
    expect(screen.getByRole('checkbox', { name: 'Knee - Left' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    await user.click(screen.getByRole('checkbox', { name: 'Chest' }));
    await user.click(screen.getByRole('checkbox', { name: 'Lumbar' }));
    expect(changes.at(-1)).toEqual([
      { code: 'left_knee', view: 'back' },
      { code: 'chest', view: 'front' },
      { code: 'lumbar', view: 'back' },
    ]);

    // tapping it on the front figure removes it too
    await user.click(screen.getByRole('checkbox', { name: 'Knee - Left' }));
    expect(changes.at(-1).map((area) => area.code)).toEqual(['chest', 'lumbar']);

    await user.click(screen.getByRole('button', { name: 'Remove Chest' }));
    expect(changes.at(-1)).toEqual([{ code: 'lumbar', view: 'back' }]);
  });

  it('toggles with the keyboard and ignores unknown codes', async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ code: 'not_a_region', view: 'front' }]} />);
    expect(screen.getByText(/No areas selected yet/)).toBeInTheDocument();

    screen.getByRole('checkbox', { name: 'Abdomen' }).focus();
    await user.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: 'Abdomen' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

describe('AnatomyPainSelector animations', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete SVGSVGElement.prototype.getScreenCTM;
    delete SVGSVGElement.prototype.createSVGPoint;
  });

  it('shows a ripple where an area is tapped to select it, then removes it', () => {
    vi.useFakeTimers();
    // jsdom has no SVG geometry: screen and SVG coordinates are the same here
    SVGSVGElement.prototype.getScreenCTM = () => ({ inverse: () => ({}) });
    SVGSVGElement.prototype.createSVGPoint = () => ({
      x: 0,
      y: 0,
      matrixTransform() {
        return { x: this.x, y: this.y };
      },
    });
    const { container } = render(<Harness />);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Chest' }), {
      clientX: 120,
      clientY: 140,
    });
    const ripple = container.querySelector('circle[r="20"]');
    expect(ripple).toHaveAttribute('cx', '120');
    expect(ripple).toHaveAttribute('cy', '140');

    // no ripple when deselecting
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chest' }), {
      clientX: 120,
      clientY: 140,
    });
    expect(container.querySelectorAll('circle[r="20"]')).toHaveLength(1);

    act(() => vi.advanceTimersByTime(700));
    expect(container.querySelector('circle[r="20"]')).toBeNull();
  });
});

describe('AnatomyPainSummary', () => {
  it('shows both figures read-only with the recorded areas and details', () => {
    render(
      <AnatomyPainSummary
        areas={[
          { code: 'right_knee', view: 'front' },
          { code: 'lumbar', view: 'back' },
        ]}
        gender="female"
        severity="severe"
        description="Worse in the morning"
      />,
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getAllByRole('group')).toHaveLength(2);
    expect(screen.getByText('Knee - Right', { selector: 'li span' })).toBeInTheDocument();
    expect(screen.getByText('Severe')).toBeInTheDocument();
    expect(screen.getByText('Worse in the morning')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-region="right_knee"]')).toHaveLength(2);
  });
});
