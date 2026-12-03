import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/config/api.config';
import { FILE_FOLDERS, fileHint, fileProblem } from '@/constants/files';
import { db } from '@/mocks/db';
import '@/mocks/data/tenants';
import apiClient from '@/services/apiClient';
import { fileService } from '@/services/fileService';
import { createAuthState, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { withImageId } from '../organizationHelpers';
import OrgClinicsPage from '../pages/OrgClinicsPage';

const ORG = db.tenants.find((org) => org.code === 'riverbend');
const clone = (rows) => JSON.parse(JSON.stringify(rows));
const SNAPSHOT = { clinics: clone(db.tenantClinics), org: clone(ORG) };
const png = (name = 'logo.png', size = 64) =>
  new File([new Uint8Array(size).fill(7)], name, { type: 'image/png' });

beforeEach(() => {
  db.tenantClinics.splice(0, db.tenantClinics.length, ...clone(SNAPSHOT.clinics));
  Object.assign(ORG, clone(SNAPSHOT.org));
  db.files.splice(0, db.files.length);
});

const spies = [];
const spyOn = (method) => {
  const spy = vi.spyOn(apiClient, method);
  spies.push(spy);
  return spy;
};
afterEach(() => spies.splice(0).forEach((spy) => spy.mockRestore()));

describe('shared file upload', () => {
  it('knows each folder rules', () => {
    expect(fileHint(FILE_FOLDERS.ORG_LOGOS)).toBe('PNG, JPG or WebP up to 512 KB');
    expect(fileHint(FILE_FOLDERS.DOCUMENTS)).toBe('PNG, JPG, WebP or PDF up to 5 MB');
    expect(fileProblem(png('a.png', 600 * 1024), FILE_FOLDERS.USER_AVATARS)).toMatch(/512 KB/);
    expect(fileProblem(png('a.png', 600 * 1024), FILE_FOLDERS.IMAGES)).toBeNull();
    const pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    expect(fileProblem(pdf, FILE_FOLDERS.IMAGES)).toMatch(/PNG, JPG or WebP/);
    expect(fileProblem(pdf, FILE_FOLDERS.ATTACHMENTS)).toBeNull();
  });

  it('uploads a new file as plain base64 and keeps an existing id as it is', async () => {
    createAuthState();
    const post = spyOn('post');
    expect(await fileService.resolveFileId('existing-id', FILE_FOLDERS.ORG_LOGOS)).toBe(
      'existing-id',
    );
    expect(await fileService.resolveFileId(null, FILE_FOLDERS.ORG_LOGOS)).toBeNull();
    expect(post).not.toHaveBeenCalled();

    const id = await fileService.resolveFileId(png(), FILE_FOLDERS.ORG_LOGOS);
    expect(post).toHaveBeenCalledWith('/files', {
      folder: 'org-logos',
      contentType: 'image/png',
      data: expect.not.stringContaining('base64,'),
      fileName: 'logo.png',
    });
    expect(db.files).toEqual([expect.objectContaining({ id, folder: 'org-logos', public: true })]);
    expect(fileService.publicUrl(id)).toBe(`${API_CONFIG.baseURL}/files/public/${id}`);
  });

  it('rejects a file the folder does not take, without calling the API', async () => {
    const post = spyOn('post');
    await expect(
      fileService.upload(png('big.png', 600 * 1024), FILE_FOLDERS.ORG_LOGOS),
    ).rejects.toMatchObject({ code: 'invalid_file' });
    expect(post).not.toHaveBeenCalled();
  });

  it('reads a private file back', async () => {
    createAuthState();
    const { id, link } = await fileService.upload(png('scan.png'), FILE_FOLDERS.IMAGES);
    expect(link).toBe(`/api/v1/files/${id}/content`);
    const blob = await fileService.getBlob(id);
    expect(blob).toMatchObject({ type: 'image/png', size: 64, fileName: 'scan.png' });
  });

  it('sends imageId only when the image changed', () => {
    expect(withImageId({ a: 1 }, null)).toEqual({ a: 1 });
    expect(withImageId({ a: 1 }, 'new')).toEqual({ a: 1, imageId: 'new' });
    expect(withImageId({ a: 1 }, 'same', { imageId: 'same' })).toEqual({ a: 1 });
    expect(withImageId({ a: 1 }, 'new', { imageId: 'old' })).toEqual({ a: 1, imageId: 'new' });
    expect(withImageId({ a: 1 }, null, { imageId: 'old' })).toEqual({ a: 1, imageId: null });
  });
});

describe('clinic logo', () => {
  it('uploads a new logo on save, then leaves it alone when only other fields change', async () => {
    const { user } = renderWithProviders(<OrgClinicsPage />);
    const branch = db.tenantClinics.find(
      (clinic) => clinic.organizationId === ORG.id && !clinic.primary,
    );
    const saved = () => db.tenantClinics.find((clinic) => clinic.id === branch.id);

    await user.click(await screen.findByRole('button', { name: `Edit ${branch.name}` }));
    let dialog = await screen.findByRole('dialog');
    await user.upload(within(dialog).getByLabelText('Clinic logo'), png());
    expect(db.files).toHaveLength(0); // nothing is uploaded before saving
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(saved().imageId).toBeTruthy());
    const { imageId } = saved();
    expect(db.files.map((file) => file.id)).toEqual([imageId]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    const patch = spyOn('patch');
    await user.click(await screen.findByRole('button', { name: `Edit ${branch.name}` }));
    dialog = await screen.findByRole('dialog');
    const city = within(dialog).getByLabelText(/city/i);
    await user.clear(city);
    await user.type(city, 'Salem');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(saved().profile.address.city).toBe('Salem'));
    expect(patch.mock.calls[0][1]).not.toHaveProperty('imageId');
    expect(saved().imageId).toBe(imageId);
    expect(db.files).toHaveLength(1);
  });
});
