import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { buildClinicalDashboard } from '@/mocks/data/dashboards/clinical';
import { server } from '@/mocks/server';
import { apiUrl, fail, ok } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import ClinicalDashboardPage from '../pages/ClinicalDashboardPage';

const renderPage = (options) =>
  renderWithProviders(<ClinicalDashboardPage />, {
    route: ROUTES.DASHBOARD_CLINICAL,
    path: ROUTES.DASHBOARD_CLINICAL,
    ...options,
  });

describe('ClinicalDashboardPage', () => {
  it('renders clinical KPIs and widgets from the API', async () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Clinical Dashboard' })).toBeInTheDocument();

    const metrics = await screen.findByRole('region', { name: 'Clinical key metrics' });
    ['Inpatients', 'Critical Patients', 'Pending Lab Results', 'Avg Length of Stay'].forEach(
      (title) => expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument(),
    );

    [
      'Early Warning - Deteriorating Patients',
      'Critical Lab Results',
      'Admissions by Department',
      'Top Diagnoses',
      'Infection Control',
      'Clinical Activity',
    ].forEach((title) => expect(screen.getByRole('heading', { name: title })).toBeInTheDocument());

    // Early warning table: NEWS2 column + vitals, with patient links and text risk labels.
    const table = screen.getByRole('table', { name: /elevated NEWS2/i });
    ['NEWS2', 'HR', 'BP', 'SpO₂', 'Temp', 'RR'].forEach((header) =>
      expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument(),
    );
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.length).toBeGreaterThan(0);
    expect(within(rows[0]).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/patients\/PT-/),
    );
    expect(within(table).getAllByText(/· (Low|Medium|High)$/).length).toBe(rows.length);
  });

  it('acknowledges a critical lab result locally', async () => {
    const payload = buildClinicalDashboard(new URLSearchParams(), {});
    const lab = {
      id: 'LO-TEST-1',
      patientId: 'PT-1001',
      patientName: 'Test Patient',
      inpatient: true,
      testName: 'Basic Metabolic Panel',
      parameter: 'Potassium',
      value: 6.8,
      unit: 'mmol/L',
      low: 3.5,
      high: 5.1,
      direction: 'high',
      resultedAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      doctorName: 'Dr. Test',
      priority: 'stat',
      acknowledged: false,
    };
    server.use(
      http.get(apiUrl('/dashboards/clinical'), () => ok({ ...payload, criticalLabs: [lab] })),
    );
    const { user } = renderPage();

    const button = await screen.findByRole('button', {
      name: 'Acknowledge Potassium result for Test Patient',
    });
    expect(screen.getByText('1 to acknowledge')).toBeInTheDocument();
    await user.click(button);

    const list = screen.getByRole('list', { name: 'Critical lab results' });
    expect(within(list).getByText('Acknowledged')).toBeInTheDocument();
    expect(screen.getByText('All acknowledged')).toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/clinical'), () => fail(503, 'upstream down')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load the clinical dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
