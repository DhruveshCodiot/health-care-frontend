import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/constants/routes';
import { DYNAMIC_FORM_SEED } from '@/mocks/data/dynamicForms';
import { resetDynamicForms } from '@/mocks/handlers/formHandlers';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { formBuilderSchema } from '@/validations/formBuilderValidation';
import TemplatesPage from '../../pages/TemplatesPage';
import FormRenderer from '../components/FormRenderer';
import {
  buildAnswerSchema,
  changeFieldType,
  duplicateField,
  emptyField,
  formInitialValues,
  moveItem,
  toAnswers,
  toFormPayload,
} from '../formHelpers';
import { formService } from '../formService';
import FormBuilderPage from '../pages/FormBuilderPage';

const intake = DYNAMIC_FORM_SEED[0];

beforeEach(() => resetDynamicForms());

describe('form helpers', () => {
  it('stores label, type, required, options and order', () => {
    const question = {
      ...emptyField('single_choice'),
      label: ' Which side? ',
      required: true,
      options: [
        { id: 'a', label: 'Left', value: '' },
        { id: 'b', label: 'Right', value: 'r' },
        { id: 'c', label: 'Left', value: '' },
        { id: 'd', label: ' ', value: '' },
      ],
    };
    const section = { ...emptyField('section'), label: 'History', required: true };
    const payload = toFormPayload({
      title: ' Intake ',
      description: '',
      fields: [section, question],
    });

    expect(payload).toMatchObject({ title: 'Intake', description: null, status: 'draft' });
    expect(payload.fields[0]).toMatchObject({ order: 0, type: 'section', required: false });
    expect(payload.fields[1]).toMatchObject({
      id: question.id,
      order: 1,
      label: 'Which side?',
      required: true,
    });
    // Stored values are kept; new ones come from the label and stay unique; blanks are dropped.
    expect(payload.fields[1].options).toEqual([
      { id: 'a', label: 'Left', value: 'left', order: 0 },
      { id: 'b', label: 'Right', value: 'r', order: 1 },
      { id: 'c', label: 'Left', value: 'left_2', order: 2 },
    ]);
  });

  it('round-trips a stored form and copies it with new ids', () => {
    const values = formInitialValues(intake);
    expect(toFormPayload(values, 'published').fields).toEqual(intake.fields);

    const copy = formInitialValues(intake, { duplicate: true });
    expect(copy.title).toBe('New patient intake (copy)');
    expect(copy.fields.map((field) => field.id)).not.toContain(intake.fields[0].id);
  });

  it('moves, duplicates and retypes questions', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
    const text = { ...emptyField(), label: 'Side', required: true };
    expect(changeFieldType(text, 'dropdown').options).toHaveLength(1);
    expect(changeFieldType(text, 'section').required).toBe(false);
    expect(duplicateField(text)).toMatchObject({ label: 'Side', required: true });
    expect(duplicateField(text).id).not.toBe(text.id);
  });

  it('validates the builder and the answers', async () => {
    const bad = {
      title: '',
      description: '',
      fields: [{ ...emptyField('dropdown'), options: [] }],
    };
    const error = await formBuilderSchema.validate(bad, { abortEarly: false }).catch((e) => e);
    expect(error.errors).toEqual(
      expect.arrayContaining([
        'Form title is required',
        'Question text is required',
        'Add at least one option',
      ]),
    );

    const schema = buildAnswerSchema(intake.fields);
    const empty = await schema.validate({}, { abortEarly: false }).catch((e) => e);
    // Four required questions; the section and the optional ones do not complain.
    expect(empty.errors).toHaveLength(4);
    await expect(schema.validateAt('fld_intake_9', { fld_intake_9: '30' })).rejects.toThrow(
      'Enter 24 or less',
    );

    expect(
      await toAnswers(intake.fields, {
        fld_intake_5: '7',
        fld_intake_6: ['stairs'],
        fld_intake_9: '',
      }),
    ).toEqual(
      expect.arrayContaining([
        { fieldId: 'fld_intake_5', label: 'Pain right now', type: 'scale', value: 7 },
        {
          fieldId: 'fld_intake_6',
          label: 'What makes it worse?',
          type: 'multi_choice',
          value: ['stairs'],
        },
        {
          fieldId: 'fld_intake_9',
          label: 'Hours of sleep on a typical night',
          type: 'number',
          value: null,
        },
      ]),
    );
  });

  it('stores an image question and uploads its answer', async () => {
    const photo = { ...emptyField('image'), label: 'Photo of the knee', maxFiles: '2' };
    const [stored] = toFormPayload({ title: 'Knee', description: '', fields: [photo] }).fields;
    expect(stored).toMatchObject({
      type: 'image',
      required: false,
      upload: { folder: 'images', maxFiles: 2 },
    });
    expect(formInitialValues({ title: 'Knee', fields: [stored] }).fields[0].maxFiles).toBe('2');

    const png = (name) => new File(['x'], name, { type: 'image/png' });
    const schema = buildAnswerSchema([{ ...stored, required: true }]);
    const check = (files) =>
      schema.validate({ [stored.id]: files }).catch((error) => error.message);
    expect(await check([])).toBe('This question is required');
    expect(await check([png('a.png'), png('b.png'), png('c.png')])).toBe(
      'Up to 2 images are allowed',
    );
    expect(await check([new File(['x'], 'a.gif', { type: 'image/gif' })])).toBe(
      'Upload a PNG, JPG or WebP file',
    );

    // A just-picked file is uploaded; an id that is already stored is kept.
    const upload = vi.fn(async (file) => `id-${file.name}`);
    expect(await toAnswers([stored], { [stored.id]: [png('a.png'), 'f00d'] }, upload)).toEqual([
      {
        fieldId: stored.id,
        label: 'Photo of the knee',
        type: 'image',
        value: ['id-a.png', 'f00d'],
      },
    ]);
    expect(upload).toHaveBeenCalledTimes(1);
  });
});

describe('FormRenderer', () => {
  it('renders the stored fields in order and submits the answers', async () => {
    const onSubmit = vi.fn();
    const { user } = renderWithProviders(<FormRenderer form={intake} onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findAllByText('This question is required')).toHaveLength(4);
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/what is the main problem/i), 'Knee pain');
    await user.type(screen.getByLabelText(/when did it start/i), '2026-11-01');
    await user.click(screen.getByRole('radio', { name: 'Gradually' }));
    await user.click(screen.getByRole('radio', { name: '6' }));
    await user.click(screen.getByRole('checkbox', { name: 'Stairs' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const answers = onSubmit.mock.calls[0][0];
    // The section headings store nothing; the optional photo question stores an empty list.
    expect(answers).toHaveLength(9);
    expect(answers.at(-1)).toMatchObject({ type: 'image', value: [] });
    expect(answers.slice(0, 5).map((answer) => answer.value)).toEqual([
      'Knee pain',
      '2026-11-01',
      'gradually',
      6,
      ['stairs'],
    ]);
  });
});

describe('FormRenderer · image upload', () => {
  const form = {
    title: 'Photos',
    description: null,
    fields: [
      {
        id: 'fld_photo',
        order: 0,
        type: 'image',
        label: 'Photo of the area',
        description: null,
        required: true,
        upload: { folder: 'images', maxFiles: 2 },
      },
    ],
  };
  const png = (name) => new File(['x'], name, { type: 'image/png' });

  it('collects images up to the limit and uploads them on submit', async () => {
    const onSubmit = vi.fn();
    const uploadImage = vi.fn(async (file) => `id-${file.name}`);
    const { user } = renderWithProviders(
      <FormRenderer form={form} onSubmit={onSubmit} uploadFile={uploadImage} />,
    );

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText('This question is required')).toBeInTheDocument();

    // Three picked, two allowed: the third is left out and the picker goes away.
    await user.upload(screen.getByLabelText('Photo of the area'), [
      png('front.png'),
      png('side.png'),
      png('back.png'),
    ]);
    expect(screen.getByText('Only 2 images can be added')).toBeInTheDocument();
    const added = screen.getByRole('list', { name: /added images/i });
    expect(within(added).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByLabelText('Photo of the area')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove side.png' }));
    expect(screen.getByLabelText('Photo of the area')).toBeInTheDocument();
    expect(uploadImage).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual([
      { fieldId: 'fld_photo', label: 'Photo of the area', type: 'image', value: ['id-front.png'] },
    ]);
  });

  it('shows why the upload failed and keeps the answers', async () => {
    const onSubmit = vi.fn();
    // The file API's error, in the app's error shape (as `fileService.upload` rejects).
    const uploadImage = vi.fn().mockRejectedValue({
      status: 400,
      code: 'invalid_file',
      message: 'The file is too large',
      fieldErrors: {},
    });
    const { user } = renderWithProviders(
      <FormRenderer form={form} onSubmit={onSubmit} uploadFile={uploadImage} />,
    );
    await user.upload(screen.getByLabelText('Photo of the area'), png('front.png'));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('The file is too large')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Remove front.png' })).toBeInTheDocument();
  });
});

describe('Templates page · Forms tab', () => {
  it('lists the forms, opens one and deletes it', async () => {
    const { user } = renderWithProviders(<TemplatesPage />, {
      route: `${ROUTES.ORG_TEMPLATES}?tab=forms`,
    });
    const list = await screen.findByRole('list', { name: 'Forms' });
    expect(within(list).getAllByRole('article')).toHaveLength(DYNAMIC_FORM_SEED.length);
    expect(screen.getByRole('link', { name: 'New form' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search forms'), 'check-in');
    expect(
      within(screen.getByRole('list', { name: 'Forms' })).getAllByRole('article'),
    ).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Home exercise check-in' }));
    const panel = screen.getByRole('dialog', { name: 'Home exercise check-in' });
    expect(within(panel).getByText('1 (Easy) to 5 (Too hard)')).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete form' }));
    expect(await screen.findByText('No forms match')).toBeInTheDocument();
  });
});

describe('FormBuilderPage', () => {
  const renderNew = () =>
    renderWithProviders(<FormBuilderPage />, {
      route: ROUTES.ORG_FORM_NEW,
      path: ROUTES.ORG_FORM_NEW,
      extraRoutes: [{ path: '*', element: <p>Forms</p> }],
    });

  it('builds a form, reorders it and publishes it', async () => {
    const create = vi.spyOn(formService, 'create');
    const { user } = renderNew();

    // Saving an empty form points at what is missing.
    await user.click(screen.getByRole('button', { name: 'Publish form' }));
    expect(await screen.findByText('Form title is required')).toBeInTheDocument();
    expect(screen.getByText('Question text is required')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/form title/i), 'Knee check');
    await user.type(screen.getByLabelText('Question'), 'Which knee?');
    await user.selectOptions(screen.getByLabelText('Answer type'), 'single_choice');
    await user.clear(screen.getByLabelText('Option 1'));
    await user.type(screen.getByLabelText('Option 1'), 'Left{Enter}');
    await user.type(screen.getByLabelText('Option 2'), 'Right');
    await user.click(screen.getByRole('switch', { name: 'Required' }));

    // A second question from the palette, then moved to the top.
    await user.click(screen.getByRole('button', { name: 'Linear scale' }));
    const second = within(screen.getByRole('group', { name: 'Question 2' }));
    await user.type(second.getByLabelText('Question'), 'Pain now');
    await user.selectOptions(second.getByLabelText('From'), '0');
    await user.selectOptions(second.getByLabelText('To'), '10');
    await user.click(second.getByRole('button', { name: 'Move question 2 up' }));
    expect(screen.getByRole('group', { name: 'Question 1' })).toBeInTheDocument();

    // The preview renders the stored form.
    await user.click(screen.getByRole('tab', { name: /preview/i }));
    expect(screen.getByRole('radio', { name: 'Left' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '10' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Publish form' }));
    expect(await screen.findByText('Forms')).toBeInTheDocument();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Knee check',
        status: 'published',
        fields: [
          expect.objectContaining({
            order: 0,
            type: 'scale',
            label: 'Pain now',
            required: false,
            scale: { min: 0, max: 10, minLabel: null, maxLabel: null },
          }),
          expect.objectContaining({
            order: 1,
            type: 'single_choice',
            label: 'Which knee?',
            required: true,
            options: [
              expect.objectContaining({ label: 'Left', value: 'left', order: 0 }),
              expect.objectContaining({ label: 'Right', value: 'right', order: 1 }),
            ],
          }),
        ],
      }),
    );
  });

  it('edits a stored form', async () => {
    const update = vi.spyOn(formService, 'update');
    const { user } = renderWithProviders(<FormBuilderPage />, {
      route: '/admin/templates/forms/FRM-1002',
      path: ROUTES.ORG_FORM_EDIT,
      extraRoutes: [{ path: '*', element: <p>Forms</p> }],
    });

    expect(await screen.findByLabelText(/form title/i)).toHaveValue('Home exercise check-in');
    expect(
      within(screen.getByRole('list', { name: 'Questions' })).getAllByRole('listitem'),
    ).toHaveLength(
      3 + 4, // three questions; the open one also lists its four options
    );
    await user.click(screen.getByRole('button', { name: 'Delete question 1' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Forms')).toBeInTheDocument();
    const [id, payload] = update.mock.calls[0];
    expect(id).toBe('FRM-1002');
    expect(payload.fields.map((field) => [field.order, field.type])).toEqual([
      [0, 'scale'],
      [1, 'paragraph'],
    ]);
  });
});
