import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Modal from '../Modal';
import ConfirmDialog from '../ConfirmDialog';

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(<Modal open={false} onClose={vi.fn()} title="Edit" />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders an accessible dialog with title and content', () => {
    render(
      <Modal open onClose={vi.fn()} title="Edit patient" description="Update details">
        <p>Body</p>
      </Modal>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Edit patient' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('Update details');
    expect(screen.getByText('Body')).toBeInTheDocument();
  });

  it('closes on Escape and on the close button', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Edit">
        <input aria-label="field" />
      </Modal>,
    );
    await userEvent.click(screen.getByLabelText('field'));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: /close dialog/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('Modal: Escape inside fields with lists', () => {
  it('lets a field with an open list (data-owns-escape) handle Escape; any other field still closes', async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Edit">
        {/* like the command palette: always "expanded", but never claims Escape */}
        <input aria-label="palette" role="combobox" aria-expanded="true" aria-controls="x" />
        <input
          aria-label="country"
          role="combobox"
          aria-expanded="true"
          aria-controls="y"
          data-owns-escape
        />
      </Modal>,
    );
    // the dialog focuses its first field one frame after opening
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await userEvent.click(screen.getByLabelText('country'));
    expect(screen.getByLabelText('country')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByLabelText('palette'));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('ConfirmDialog', () => {
  it('confirms and cancels', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog open title="Delete Patient?" onConfirm={onConfirm} onCancel={onCancel} />,
    );
    expect(screen.getByRole('alertdialog', { name: 'Delete Patient?' })).toBeInTheDocument();
    expect(screen.getByText('This action cannot be undone.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
