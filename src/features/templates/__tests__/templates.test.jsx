import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/constants/routes';
import { CARE_TEMPLATE_SEED } from '@/mocks/data/careTemplates';
import { resetCareTemplates } from '@/mocks/handlers/templateHandlers';
import { NAVIGATION } from '@/routes/navigationConfig';
import { filterNavigationByPermission } from '@/utils/permissions';
import { createAuthState, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import TemplateFormPage from '../pages/TemplateFormPage';
import TemplatesPage from '../pages/TemplatesPage';
import {
  analyseMatcher,
  deriveTemplateCode,
  describeRegions,
  matcherText,
  nextVersion,
  parseDxFamilies,
  templateInitialValues,
  toTemplatePayload,
} from '../templateHelpers';
import { templateService } from '../templateService';

const ankles = [
  { code: 'right_ankle', view: 'front' },
  { code: 'left_ankle', view: 'front' },
];

beforeEach(() => resetCareTemplates());

describe('template helpers', () => {
  it('reads diagnosis families and describes a matcher', () => {
    expect(parseDxFamilies('m76.6–, Z47.1 or M17')).toEqual(['M76.6', 'Z47.1', 'M17']);
    expect(describeRegions(ankles)).toEqual(['ankle']);
    expect(describeRegions([ankles[0], { code: 'lumbar', view: 'back' }])).toEqual([
      'lumbar',
      'ankle R',
    ]);
    expect(
      matcherText({
        regions: ankles,
        dxFamilies: ['M76.6'],
        chronicity: 'subacute',
        surgical: 'no',
      }),
    ).toBe('region ankle · M76.6– · > 6 wk · non-surgical');
  });

  it('derives the id and the next version', () => {
    expect(deriveTemplateCode('Achilles tendinopathy — mid-portion', ankles)).toBe(
      'tpl.ankle.achilles',
    );
    expect(deriveTemplateCode('Low back pain', [{ code: 'lumbar', view: 'back' }])).toBe(
      'tpl.lumbar.low',
    );
    expect(nextVersion(null)).toBe('1.0');
    expect(nextVersion('3.2', 'minor')).toBe('3.3');
    expect(nextVersion('3.2', 'major')).toBe('4.0');
  });

  it('finds ties and settles the rest by specificity', () => {
    const achilles = { regions: ankles, dxFamilies: ['M76.6'], chronicity: 'any', surgical: 'no' };
    expect(analyseMatcher(achilles, CARE_TEMPLATE_SEED).collisions).toEqual([]);

    // Same patients as the ACL template, same specificity: the engine could not choose.
    const acl = {
      regions: [{ code: 'right_knee', view: 'front' }],
      dxFamilies: ['S83.5'],
      chronicity: 'any',
      surgical: 'yes',
    };
    expect(analyseMatcher(acl, CARE_TEMPLATE_SEED).collisions.map((item) => item.code)).toEqual([
      'tpl.knee.acl-postop',
    ]);
    // ...but not against itself, and a bare region loses to every specific knee template.
    expect(analyseMatcher(acl, CARE_TEMPLATE_SEED, 'TPL-1002').collisions).toEqual([]);
    const generic = { regions: acl.regions, dxFamilies: [], chronicity: 'any', surgical: 'any' };
    expect(
      analyseMatcher(generic, CARE_TEMPLATE_SEED)
        .losesTo.map((item) => item.code)
        .sort(),
    ).toEqual(['tpl.knee.acl-postop', 'tpl.knee.tka-postop']);
  });

  it('builds the payload: blank rows dropped, version bump only on a published template', () => {
    const values = {
      ...templateInitialValues(),
      name: ' Achilles ',
      code: 'tpl.ankle.achilles',
      dxFamilies: 'm76.6',
      regions: ankles,
      measures: [
        { name: 'Heel raises', unit: 'reps' },
        { name: ' ', unit: '' },
      ],
      phases: [
        { name: 'Isometric', timeframe: '', gate: 'Pain ≤ 3/10' },
        { name: '', timeframe: '', gate: '' },
      ],
      codes: [{ code: '97110', usage: '' }],
      changeNote: 'New gate',
    };
    const payload = toTemplatePayload(values, 'active');
    expect(payload).toMatchObject({
      name: 'Achilles',
      status: 'active',
      matcher: { dxFamilies: ['M76.6'], chronicity: 'any', surgical: 'any' },
      measures: [{ name: 'Heel raises', unit: 'reps' }],
      outcome: null,
      phases: [{ name: 'Isometric', timeframe: null, gate: 'Pain ≤ 3/10' }],
      codes: [{ code: '97110', usage: null }],
      documentation: { progressNoteEvery: 10 },
    });
    expect(payload).not.toHaveProperty('bump');
    expect(toTemplatePayload(values, 'active', { published: true })).toMatchObject({
      bump: 'minor',
      changeNote: 'New gate',
    });
  });
});

describe('templates navigation', () => {
  it('is an Administration item for the organization, not for platform users', () => {
    const { user } = createAuthState();
    const keys = (who) =>
      filterNavigationByPermission(
        NAVIGATION.find((section) => section.section === 'Administration').items,
        who,
      ).map((item) => item.key);
    expect(keys(user)).toContain('org-templates');
    expect(keys({ ...user, organizationName: null, isPlatformStaff: true })).not.toContain(
      'org-templates',
    );
  });
});

describe('TemplatesPage', () => {
  it('lists the library, filters it and shows the mapping', async () => {
    const { user } = renderWithProviders(<TemplatesPage />);
    const list = await screen.findByRole('list', { name: 'Templates' });
    expect(within(list).getAllByRole('article')).toHaveLength(CARE_TEMPLATE_SEED.length);

    await user.type(screen.getByLabelText('Search templates'), 'achilles');
    expect(await screen.findByText('No templates match')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Search templates'));
    await user.type(screen.getByLabelText('Search templates'), 'S83.5');
    expect(
      within(screen.getByRole('list', { name: 'Templates' })).getAllByRole('article'),
    ).toHaveLength(1);

    await user.click(screen.getByRole('tab', { name: /the mapping/i }));
    const table = screen.getByRole('table');
    // Drafts are not part of the mapping.
    expect(within(table).getAllByRole('row')).toHaveLength(CARE_TEMPLATE_SEED.length);
    expect(within(table).getByText('region knee · S83.5– · surgical')).toBeInTheDocument();
  });

  it('opens a template and archives it', async () => {
    const { user } = renderWithProviders(<TemplatesPage />);
    await user.click(await screen.findByRole('button', { name: 'Vestibular — BPPV' }));
    const panel = screen.getByRole('dialog', { name: 'Vestibular — BPPV' });
    expect(within(panel).getByText('Negative Dix-Hallpike after manoeuvre')).toBeInTheDocument();
    expect(within(panel).getByText('Grace Lindqvist')).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Archive' }));
    await user.click(screen.getByRole('button', { name: 'Archive template' }));
    expect(await within(panel).findByRole('button', { name: 'Restore' })).toBeInTheDocument();
  });
});

describe('TemplateFormPage', () => {
  const renderNew = (route = ROUTES.ORG_TEMPLATE_NEW) =>
    renderWithProviders(<TemplateFormPage />, {
      route,
      path: ROUTES.ORG_TEMPLATE_NEW,
      extraRoutes: [{ path: '*', element: <p>Library</p> }],
    });

  it('authors a template step by step and publishes v1.0', async () => {
    const create = vi.spyOn(templateService, 'create');
    const { user } = renderNew();

    // 1 · name & matcher
    await user.type(screen.getByLabelText(/template name/i), 'Achilles tendinopathy');
    await user.type(screen.getByLabelText('Dx family'), 'M76.6');
    await user.click(screen.getByRole('button', { name: 'Continue to measures' }));
    expect(await screen.findByText('Select at least one body region')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ankle R' }));
    await user.click(screen.getByRole('button', { name: 'Ankle L' }));
    await waitFor(() => expect(screen.getByLabelText(/^id/i)).toHaveValue('tpl.ankle.achilles'));
    expect(screen.getAllByText('No collisions').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Continue to measures' }));

    // 2 · objective set
    const measure = within(screen.getByRole('group', { name: 'Measure 1' }));
    await user.type(measure.getByLabelText('Measure name'), 'Single-leg heel raises');
    await user.type(measure.getByLabelText('Unit'), 'reps');
    await user.type(screen.getByLabelText('Outcome measure'), 'VISA-A');
    expect(screen.getByLabelText('Maximum score')).toHaveValue('100');
    await user.click(screen.getByRole('button', { name: 'Continue to phases' }));

    // 3 · phases & gates: a named phase needs its gate
    const phase = within(screen.getByRole('group', { name: 'Phase I' }));
    await user.type(phase.getByLabelText('Phase I'), 'Isometric loading');
    await user.click(screen.getByRole('button', { name: 'Continue to codes' }));
    expect(await phase.findByText('Write the gate that opens the next phase')).toBeInTheDocument();
    await user.type(phase.getByLabelText(/^gate/i), 'Pain 3/10 or less with daily tasks');
    await user.click(screen.getByRole('button', { name: 'Continue to codes' }));

    // 4 · codes & cadence
    await user.click(await screen.findByRole('checkbox', { name: /97110/ }));
    await user.type(screen.getByLabelText('When 97110 is used'), 'core, every phase');
    await user.click(screen.getByRole('button', { name: 'Review and publish' }));

    // 5 · review & publish
    expect(await screen.findByText('Ready to publish')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Publish v1.0' }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0]).toMatchObject({
      name: 'Achilles tendinopathy',
      code: 'tpl.ankle.achilles',
      status: 'active',
      matcher: {
        regions: [
          { code: 'right_ankle', view: 'front' },
          { code: 'left_ankle', view: 'front' },
        ],
        dxFamilies: ['M76.6'],
      },
      measures: [{ name: 'Single-leg heel raises', unit: 'reps' }],
      outcome: { name: 'VISA-A', cadenceDays: 14, maxScore: 100 },
      phases: [{ name: 'Isometric loading', gate: 'Pain 3/10 or less with daily tasks' }],
      codes: [{ code: '97110', usage: 'core, every phase' }],
    });
    expect(await screen.findByText('Library')).toBeInTheDocument();
    const { data } = await create.mock.results[0].value;
    expect(data).toMatchObject({ status: 'active', version: '1.0' });
    create.mockRestore();
  }, 60000);

  it('warns about a tie with an active template and blocks publishing', async () => {
    const { user } = renderNew();
    await user.type(screen.getByLabelText(/template name/i), 'ACL repair');
    await user.type(screen.getByLabelText('Dx family'), 'S83.5');
    await user.selectOptions(screen.getByLabelText('Surgical'), 'yes');
    await user.click(screen.getByRole('button', { name: 'Knee R' }));
    expect((await screen.findAllByText('1 collision')).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /review & publish/i }));
    expect(screen.getByText('Not ready yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish v1.0' })).toBeDisabled();
  });

  it('saves a draft with only a name, and starts a copy from an existing template', async () => {
    const create = vi.spyOn(templateService, 'create');
    const { user, unmount } = renderNew();
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText('Template name is required')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/template name/i), 'Wrist sprain');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0]).toMatchObject({
      code: 'tpl.general.wrist',
      status: 'draft',
      measures: [],
    });
    unmount();
    create.mockRestore();

    renderNew(`${ROUTES.ORG_TEMPLATE_NEW}?copy=TPL-1010`);
    expect(await screen.findByLabelText(/template name/i)).toHaveValue('Vestibular — BPPV (copy)');
    expect(screen.getByLabelText('Dx family')).toHaveValue('H81.1');
  });

  it('publishes the next version of an existing template', async () => {
    const update = vi.spyOn(templateService, 'update');
    const { user } = renderWithProviders(<TemplateFormPage />, {
      route: '/admin/templates/TPL-1010',
      path: ROUTES.ORG_TEMPLATE_EDIT,
      extraRoutes: [{ path: '*', element: <p>Library</p> }],
    });
    expect(await screen.findByLabelText(/^id/i)).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /review & publish/i }));
    await user.selectOptions(screen.getByLabelText('Version'), 'major');
    await user.type(screen.getByLabelText('What changed'), 'New discharge gate');
    await user.click(screen.getByRole('button', { name: 'Publish v2.0' }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0]).toEqual([
      'TPL-1010',
      expect.objectContaining({ bump: 'major', changeNote: 'New discharge gate' }),
    ]);
    const { data } = await update.mock.results[0].value;
    expect(data.version).toBe('2.0');
    expect(data.versions[0]).toMatchObject({ version: '2.0', note: 'New discharge gate' });
    update.mockRestore();
  });
});
