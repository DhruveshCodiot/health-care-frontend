import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/mocks/db';
import '@/mocks/data/tenants';
import { locationProblem } from '@/mocks/handlers/locationHandlers';
import apiClient from '@/services/apiClient';
import { locationService } from '@/services/locationService';
import { createAuthState, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import OrgClinicsPage from '@/features/organization/pages/OrgClinicsPage';
import { withClinicLocation } from '../tenantHelpers';

const ORG = db.tenants.find((org) => org.code === 'riverbend');
const clone = (rows) => JSON.parse(JSON.stringify(rows));
const SNAPSHOT = { clinics: clone(db.tenantClinics), org: clone(ORG) };

beforeEach(() => {
  db.tenantClinics.splice(0, db.tenantClinics.length, ...clone(SNAPSHOT.clinics));
  Object.assign(ORG, clone(SNAPSHOT.org), { clinicLimit: 10 });
  locationService.clearCache();
});

const spies = [];
afterEach(() => spies.splice(0).forEach((spy) => spy.mockRestore()));
const spyOn = (method) => {
  const spy = vi.spyOn(apiClient, method);
  spies.push(spy);
  return spy;
};
const sentAddress = (spy) => spy.mock.calls.at(-1)[1].profile.address;

/** Search a country / state / city field and pick the option. */
const pick = async (user, dialog, label, search, option = search) => {
  const field = within(dialog).getByRole('combobox', { name: new RegExp(`^${label}`) });
  await user.clear(field);
  await user.type(field, search);
  await user.click(await within(dialog).findByRole('option', { name: new RegExp(option) }));
  return field;
};

describe('clinic location ids', () => {
  it('looks up the country and state ids by code; the city id only when one was picked', async () => {
    createAuthState();
    expect(
      await locationService.resolveAddressIds({ countryCode: 'US', stateCode: 'TX', cityId: '' }),
    ).toEqual({ countryId: 233, stateId: 1407 });
    expect(
      await locationService.resolveAddressIds({
        countryCode: 'US',
        stateCode: 'TX',
        cityId: 110981,
      }),
    ).toEqual({ countryId: 233, stateId: 1407, cityId: 110981 });
    // no state: no state / city id (a city id needs the state id)
    expect(
      await locationService.resolveAddressIds({ countryCode: 'US', stateCode: '', cityId: 5 }),
    ).toEqual({ countryId: 233 });
  });

  it('still sends the chosen country when the lookups fail (the API needs it for non-US rules)', async () => {
    spyOn('get').mockRejectedValue(new Error('offline'));
    const body = { name: 'X', profile: { address: { line1: '1 A St', state: 'GJ' } } };
    const sent = await withClinicLocation(body, { clinicCountryId: 101, clinicCityId: 57606 });
    // no state / city id without the lookup, but the country id comes from the form
    expect(sent.profile.address).toEqual({ line1: '1 A St', state: 'GJ', countryId: 101 });
  });

  it('the mock API answers like the real one for ids that do not belong together', () => {
    expect(locationProblem({ countryId: 233, stateId: 1407, cityId: 110981 })).toBeNull();
    expect(locationProblem({ stateId: 1407 })).toBe('invalid_location'); // state needs country
    expect(locationProblem({ countryId: 233, cityId: 110981 })).toBe('invalid_location');
    expect(locationProblem({ countryId: 39, stateId: 1407 })).toBe('invalid_location'); // TX in Canada
    expect(locationProblem({ countryId: 233, stateId: 1450, cityId: 110981 })).toBe(
      'invalid_location',
    ); // Austin is not in Alabama
    expect(locationProblem({ countryId: 2.5 })).toBe('validation_failed');
  });
});

// whole add / edit dialogs: slower than the default 5 s on a busy machine
describe('clinic address form', { timeout: 20000 }, () => {
  it('adds a clinic with a city picked from the list: country, state and city ids are sent', async () => {
    const post = spyOn('post');
    const { user } = renderWithProviders(<OrgClinicsPage />);
    await user.click(await screen.findByRole('button', { name: 'Add clinic' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add clinic' });

    // new clinics start in the United States
    await waitFor(() =>
      expect(within(dialog).getByRole('combobox', { name: /^Country/ })).toHaveValue(
        'United States',
      ),
    );
    await user.type(within(dialog).getByLabelText(/^Clinic name/), 'Riverbend PT – Austin');
    await user.type(within(dialog).getByLabelText(/^Street address/), '100 Congress Ave');
    await pick(user, dialog, 'State', 'Tex', 'Texas');
    const city = await pick(user, dialog, 'City', 'Aus', 'Austin');
    expect(city).toHaveValue('Austin');
    expect(within(dialog).getByText('From the city list')).toBeInTheDocument();

    const zip = within(dialog).getByLabelText(/^ZIP code/);
    await user.clear(zip);
    await user.type(zip, '78701');
    await user.click(within(dialog).getByRole('button', { name: 'Add clinic' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentAddress(post)).toMatchObject({
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      countryId: 233,
      stateId: 1407,
      cityId: 110981,
    });
    const saved = db.tenantClinics.find((clinic) => clinic.name === 'Riverbend PT – Austin');
    expect(saved.profile.address).toMatchObject({ countryId: 233, stateId: 1407, cityId: 110981 });
  });

  it('keeps a typed city that is not in the list (no city id) and resends the ids on edit', async () => {
    const post = spyOn('post');
    const patch = spyOn('patch');
    const { user } = renderWithProviders(<OrgClinicsPage />);
    await user.click(await screen.findByRole('button', { name: 'Add clinic' }));
    let dialog = await screen.findByRole('dialog', { name: 'Add clinic' });
    await user.type(within(dialog).getByLabelText(/^Clinic name/), 'Lakeway Annex');
    await user.type(within(dialog).getByLabelText(/^Street address/), '9 Lake Rd');
    await pick(user, dialog, 'State', 'Texas');
    const city = within(dialog).getByRole('combobox', { name: /^City/ });
    await user.clear(city);
    await user.type(city, 'Lakeway');
    expect(await within(dialog).findByText(/“Lakeway” is saved as typed/)).toBeInTheDocument();
    const zip = within(dialog).getByLabelText(/^ZIP code/);
    await user.clear(zip);
    await user.type(zip, '78734');
    await user.click(within(dialog).getByRole('button', { name: 'Add clinic' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sentAddress(post)).toMatchObject({ city: 'Lakeway', countryId: 233, stateId: 1407 });
    expect(sentAddress(post)).not.toHaveProperty('cityId');

    // edit only the phone: the address (replaced as a whole) goes back with its ids
    await user.click(await screen.findByRole('button', { name: 'Edit Lakeway Annex' }));
    dialog = await screen.findByRole('dialog', { name: 'Edit clinic' });
    await user.type(within(dialog).getByLabelText(/^Phone$/), '5125550100');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(sentAddress(patch)).toMatchObject({ countryId: 233, stateId: 1407, city: 'Lakeway' });
  });

  it('clears a listed city when the state changes, and state and city when the country changes', async () => {
    const { user } = renderWithProviders(<OrgClinicsPage />);
    await user.click(await screen.findByRole('button', { name: 'Add clinic' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add clinic' });
    await pick(user, dialog, 'State', 'Texas');
    const city = await pick(user, dialog, 'City', 'Hou', 'Houston');
    expect(city).toHaveValue('Houston');

    const state = await pick(user, dialog, 'State', 'Oregon');
    expect(city).toHaveValue('');
    await user.click(city);
    expect(await within(dialog).findByRole('option', { name: /Portland/ })).toBeInTheDocument();
    await user.click(await within(dialog).findByRole('option', { name: /Portland/ }));

    await pick(user, dialog, 'Country', 'Canada');
    expect(state).toHaveValue('');
    expect(city).toHaveValue('');
    await user.click(state);
    expect(await within(dialog).findByRole('option', { name: /Ontario/ })).toBeInTheDocument();
    expect(within(dialog).queryByRole('option', { name: /Texas/ })).not.toBeInTheDocument();
  });

  it('works for any country: India / Gujarat / Ahmedabad sends their ids', async () => {
    const post = spyOn('post');
    const { user } = renderWithProviders(<OrgClinicsPage />);
    await user.click(await screen.findByRole('button', { name: 'Add clinic' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add clinic' });
    await user.type(within(dialog).getByLabelText(/^Clinic name/), 'Zydus Ahmedabad');
    await user.type(within(dialog).getByLabelText(/^Street address/), 'SG Highway');
    await pick(user, dialog, 'Country', 'Ind', 'India');
    await pick(user, dialog, 'State', 'Guj', 'Gujarat');
    await pick(user, dialog, 'City', 'Ahm', 'Ahmedabad');
    // outside the US it is a postal code, not a ZIP code
    expect(within(dialog).queryByLabelText(/^ZIP code/)).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/^Postal code/), '380015');
    // no time zone field
    expect(within(dialog).queryByRole('combobox', { name: /^Time zone/ })).not.toBeInTheDocument();
    // the clinic's time zone is not shown at all (times show in each viewer's own zone)
    expect(within(dialog).queryByText(/Time zone/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add clinic' }));

    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(sentAddress(post)).toMatchObject({
      city: 'Ahmedabad',
      state: 'GJ',
      postalCode: '380015',
      countryId: 101,
      stateId: 4030,
      cityId: 57606,
    });
    expect(post.mock.calls.at(-1)[1].timezone).toEqual(expect.any(String));
    // accepted since the API made state / postal code country-aware
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const saved = db.tenantClinics.find((clinic) => clinic.name === 'Zydus Ahmedabad');
    expect(saved.profile.address).toMatchObject({
      state: 'GJ',
      postalCode: '380015',
      stateId: 4030,
    });
  });

  it('checks postal codes by country: a US ZIP code, any 1-16 characters elsewhere', async () => {
    const { user } = renderWithProviders(<OrgClinicsPage />);
    await user.click(await screen.findByRole('button', { name: 'Add clinic' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add clinic' });
    const zip = within(dialog).getByLabelText(/^ZIP code/);
    await user.type(zip, 'M5V 2T6');
    await user.tab();
    expect(await within(dialog).findByText(/Enter a ZIP code like/)).toBeInTheDocument();

    await pick(user, dialog, 'Country', 'Canada');
    const postal = within(dialog).getByLabelText(/^Postal code/);
    await user.clear(postal);
    await user.type(postal, 'M5V 2T6');
    await user.tab();
    expect(within(dialog).queryByText(/Enter a ZIP code like/)).not.toBeInTheDocument();
    // an empty phone follows the clinic's country
    expect(within(dialog).getByRole('combobox', { name: 'Phone country code' })).toHaveValue(
      'CA +1',
    );
    await user.type(postal, '-ABCDEFGHIJ');
    await user.tab();
    expect(
      await within(dialog).findByText('Postal code must be at most 16 characters'),
    ).toBeInTheDocument();
  });

  it('keyboard: Enter on an untouched list keeps the value; Escape closes the list, not the dialog', async () => {
    const { user } = renderWithProviders(<OrgClinicsPage />);
    await user.click(await screen.findByRole('button', { name: 'Add clinic' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add clinic' });
    const country = within(dialog).getByRole('combobox', { name: /^Country/ });
    await waitFor(() => expect(country).toHaveValue('United States'));
    await pick(user, dialog, 'State', 'Texas');

    // focus opens the list; Enter without typing or arrowing must not pick the first country
    await user.click(country);
    expect(country).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Enter}');
    expect(country).toHaveValue('United States');
    expect(within(dialog).getByRole('combobox', { name: /^State/ })).toHaveValue('Texas');

    // Escape closes the open list only
    await user.click(country);
    expect(country).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Add clinic' })).toBeInTheDocument();
    expect(country).toHaveAttribute('aria-expanded', 'false');
    // the field only claims Escape while its list is open
    expect(country).not.toHaveAttribute('data-owns-escape');
    // a second Escape (list closed) closes the dialog as before
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('saves an Indian phone as country id + digits, shows it with +91, and clears it on edit', async () => {
    const post = spyOn('post');
    const patch = spyOn('patch');
    const { user } = renderWithProviders(<OrgClinicsPage />);
    await user.click(await screen.findByRole('button', { name: 'Add clinic' }));
    let dialog = await screen.findByRole('dialog', { name: 'Add clinic' });
    await user.type(within(dialog).getByLabelText(/^Clinic name/), 'Zydus Nikol');
    await user.type(within(dialog).getByLabelText(/^Street address/), 'Nikol');
    await pick(user, dialog, 'Country', 'India');
    // the empty phone follows the clinic's country
    expect(within(dialog).getByRole('combobox', { name: 'Phone country code' })).toHaveValue(
      'IN +91',
    );
    await pick(user, dialog, 'State', 'Gujarat');
    await pick(user, dialog, 'City', 'Ahm', 'Ahmedabad');
    await user.type(within(dialog).getByLabelText(/^Postal code/), '382350');

    const phone = within(dialog).getByLabelText(/^Phone$/);
    await user.type(phone, '12345 67890');
    await user.tab();
    expect(await within(dialog).findByText(/mobile number starting with 6-9/)).toBeInTheDocument();
    await user.clear(phone);
    await user.type(phone, '98765 43210');
    await user.click(within(dialog).getByRole('button', { name: 'Add clinic' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(post.mock.calls.at(-1)[1].profile).toMatchObject({
      phoneCountryId: 101,
      phone: '9876543210',
    });
    expect(await screen.findByText('+91 98765 43210')).toBeInTheDocument();

    // edit: empty the phone -> phone: null clears it
    await user.click(await screen.findByRole('button', { name: 'Edit Zydus Nikol' }));
    dialog = await screen.findByRole('dialog', { name: 'Edit clinic' });
    expect(within(dialog).getByLabelText(/^Phone$/)).toHaveValue('9876543210');
    await user.clear(within(dialog).getByLabelText(/^Phone$/));
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch.mock.calls.at(-1)[1].profile.phone).toBeNull();
    const saved = db.tenantClinics.find((clinic) => clinic.name === 'Zydus Nikol');
    expect(saved.profile.phone).toBeUndefined();
  });
});
