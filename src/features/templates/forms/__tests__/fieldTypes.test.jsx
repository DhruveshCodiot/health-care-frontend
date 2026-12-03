import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/constants/routes';
import { DYNAMIC_FORM_SEED } from '@/mocks/data/dynamicForms';
import { resetDynamicForms } from '@/mocks/handlers/formHandlers';
import { fireEvent, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { formBuilderSchema } from '@/validations/formBuilderValidation';
import FormRenderer from '../components/FormRenderer';
import { FIELD_TYPES, FIELD_TYPE_OPTIONS } from '../formConstants';
import {
  buildAnswerSchema,
  emptyField,
  formInitialValues,
  initialAnswers,
  toFormPayload,
} from '../formHelpers';
import { formService } from '../formService';
import FormBuilderPage from '../pages/FormBuilderPage';

/** The seed form with one question of every type. */
const showcase = DYNAMIC_FORM_SEED.find((form) => form.id === 'FRM-1004');
const byLabel = (label) => showcase.fields.find((field) => field.label === label);

beforeEach(() => resetDynamicForms());

describe('every field type', () => {
  it('is offered, stored and read back unchanged', async () => {
    const all = Object.values(FIELD_TYPES);
    expect(FIELD_TYPE_OPTIONS.map((option) => option.value).sort()).toEqual([...all].sort());
    expect([...new Set(showcase.fields.map((field) => field.type))].sort()).toEqual(
      [...all].sort(),
    );

    // Stored form -> builder values -> payload gives the same fields back.
    const values = formInitialValues(showcase);
    await expect(formBuilderSchema.validate(values)).resolves.toBeTruthy();
    const payload = toFormPayload(values, 'draft');
    expect(payload.fields).toEqual(showcase.fields);
  });

  it('starts every answer empty and validates each type', async () => {
    const answers = initialAnswers(showcase.fields);
    expect(answers[byLabel('Areas that hurt').id]).toEqual([]);
    expect(answers[byLabel('I agree to be contacted by text message').id]).toBe(false);
    expect(answers[byLabel('How far can you bend your knee?').id]).toBe('');

    const problem = (field, value) =>
      buildAnswerSchema([field])
        .validate({ [field.id]: value })
        .then(() => null)
        .catch((error) => error.message);

    expect(await problem(byLabel('Email address'), 'not-an-email')).toBe(
      'Enter a valid email address',
    );
    expect(await problem(byLabel('Email address'), '')).toBe('This question is required');
    expect(await problem(byLabel('Mobile number'), 'abc')).toBe('Enter a valid phone number');
    expect(await problem(byLabel('Mobile number'), '+91 98765 43210')).toBeNull();
    expect(await problem(byLabel('Link to your imaging report'), 'report')).toBe(
      'Enter a full link, starting with https://',
    );
    expect(await problem(byLabel('Areas that hurt'), [])).toBe('This question is required');
    expect(await problem(byLabel('How far can you bend your knee?'), '200')).toBe(
      'Enter 150 or less',
    );
    expect(await problem(byLabel('Rate your last visit'), '6')).toBe('Enter 5 or less');
    expect(await problem(byLabel('Pick the color of your resistance band'), 'red')).toBe(
      'Pick a color',
    );
    // An optional switch may stay off; a required one is a confirmation.
    const consent = byLabel('I agree to be contacted by text message');
    expect(await problem(consent, false)).toBeNull();
    expect(await problem({ ...consent, required: true }, false)).toBe('This has to be switched on');
  });

  it('checks the range slider settings in the builder', async () => {
    const slider = { ...emptyField('range'), label: 'Bend', rangeMin: '10', rangeMax: '5' };
    const errors = await formBuilderSchema
      .validate(
        { title: 'T', description: '', fields: [{ ...slider, rangeStep: '0' }] },
        { abortEarly: false },
      )
      .catch((error) => error.errors);
    expect(errors).toEqual(
      expect.arrayContaining(['Maximum value must be above the minimum', 'Step must be above 0']),
    );
    // The same settings on another type are not looked at.
    await expect(
      formBuilderSchema.validate({
        title: 'T',
        description: '',
        fields: [{ ...slider, type: 'short_text', rangeStep: '0' }],
      }),
    ).resolves.toBeTruthy();
  });
});

describe('FormRenderer · every control', () => {
  it('fills in the new controls and stores their values', async () => {
    const onSubmit = vi.fn();
    const uploadFile = vi.fn(async (file, folder) => `${folder}/${file.name}`);
    const { user } = renderWithProviders(
      <FormRenderer form={showcase} onSubmit={onSubmit} uploadFile={uploadFile} />,
    );

    await user.type(screen.getByLabelText(/email address/i), 'sam@example.com');

    // Multi-select dropdown: the list stays open while options are ticked.
    const areas = screen.getByRole('combobox', { name: /areas that hurt/i });
    await user.click(areas);
    const list = screen.getByRole('listbox', { name: 'Areas that hurt' });
    await user.click(within(list).getByRole('option', { name: 'Knee' }));
    await user.click(within(list).getByRole('option', { name: 'Hip' }));
    await user.click(within(list).getByRole('option', { name: 'Neck' }));
    await user.click(within(list).getByRole('option', { name: 'Neck' }));
    expect(within(list).getByRole('option', { name: 'Knee' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(areas).toHaveTextContent('HipKnee');

    await user.click(screen.getByRole('switch', { name: /contacted by text message/i }));
    await user.click(screen.getByRole('radio', { name: '4 stars' }));
    fireEvent.change(screen.getByLabelText('How far can you bend your knee?'), {
      target: { value: '90' },
    });
    fireEvent.change(screen.getByLabelText('Pick the color of your resistance band'), {
      target: { value: '#1D4ED8' },
    });
    await user.upload(
      screen.getByLabelText('Referral letter'),
      new File(['x'], 'referral.pdf', { type: 'application/pdf' }),
    );

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const stored = Object.fromEntries(
      onSubmit.mock.calls[0][0].map((answer) => [answer.label, answer.value]),
    );
    expect(stored).toMatchObject({
      'Email address': 'sam@example.com',
      'Areas that hurt': ['knee', 'hip'],
      'I agree to be contacted by text message': true,
      'Rate your last visit': 4,
      'How far can you bend your knee?': 90,
      'Pick the color of your resistance band': '#1d4ed8',
      'Referral letter': ['documents/referral.pdf'],
      // Left alone.
      'Preferred name': null,
      'Dominant hand': null,
      'Activities you do weekly': [],
      'Pain at rest': null,
      'Best time to call': null,
      'Photo of the area': [],
    });
  });

  it('works the multi-select dropdown from the keyboard', async () => {
    const field = byLabel('Areas that hurt');
    const onSubmit = vi.fn();
    const { user } = renderWithProviders(
      <FormRenderer form={{ title: 'One', fields: [field] }} onSubmit={onSubmit} />,
    );
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('This question is required')).toBeInTheDocument();

    screen.getByRole('combobox', { name: /areas that hurt/i }).focus();
    await user.keyboard('{ArrowDown}{Enter}{ArrowDown}{ArrowDown}{ }{Escape}');
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0][0].value).toEqual(['neck', 'low_back']);
  });
});

describe('FormBuilderPage · field settings', () => {
  it('adds the new types from the palette with their settings', async () => {
    const create = vi.spyOn(formService, 'create');
    const { user } = renderWithProviders(<FormBuilderPage />, {
      route: ROUTES.ORG_FORM_NEW,
      path: ROUTES.ORG_FORM_NEW,
      extraRoutes: [{ path: '*', element: <p>Forms</p> }],
    });

    await user.type(screen.getByLabelText(/form title/i), 'Knee review');
    await user.type(screen.getByLabelText('Question'), 'Your name');

    await user.click(screen.getByRole('button', { name: 'Range slider' }));
    let open = within(screen.getByRole('group', { name: 'Question 2' }));
    await user.type(open.getByLabelText('Question'), 'Knee bend');
    await user.clear(open.getByLabelText('Maximum value'));
    await user.type(open.getByLabelText('Maximum value'), '150');
    await user.clear(open.getByLabelText('Step'));
    await user.type(open.getByLabelText('Step'), '5');

    await user.click(screen.getByRole('button', { name: 'Star rating' }));
    open = within(screen.getByRole('group', { name: 'Question 3' }));
    await user.type(open.getByLabelText('Question'), 'Rate the visit');
    await user.selectOptions(open.getByLabelText('Number of stars'), '10');

    await user.click(screen.getByRole('button', { name: 'Multi-select' }));
    open = within(screen.getByRole('group', { name: 'Question 4' }));
    await user.type(open.getByLabelText('Question'), 'Sore areas');
    await user.clear(open.getByLabelText('Option 1'));
    await user.type(open.getByLabelText('Option 1'), 'Knee{Enter}');
    await user.type(open.getByLabelText('Option 2'), 'Hip');

    await user.click(screen.getByRole('button', { name: 'File upload' }));
    open = within(screen.getByRole('group', { name: 'Question 5' }));
    await user.type(open.getByLabelText('Question'), 'Referral');
    await user.selectOptions(open.getByLabelText('Files allowed'), '3');

    await user.click(screen.getByRole('button', { name: 'Color picker' }));
    await user.type(
      within(screen.getByRole('group', { name: 'Question 6' })).getByLabelText('Question'),
      'Band color',
    );

    await user.click(screen.getByRole('button', { name: 'Publish form' }));
    expect(await screen.findByText('Forms')).toBeInTheDocument();
    const { fields } = create.mock.calls[0][0];
    expect(fields.map((field) => field.type)).toEqual([
      'short_text',
      'range',
      'rating',
      'multi_select',
      'file',
      'color',
    ]);
    expect(fields[1].range).toEqual({ min: 0, max: 150, step: 5 });
    expect(fields[2].rating).toEqual({ max: 10 });
    expect(fields[3].options.map((option) => option.value)).toEqual(['knee', 'hip']);
    expect(fields[4].upload).toEqual({ folder: 'documents', maxFiles: 3 });
  });
});
