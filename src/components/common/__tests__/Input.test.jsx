import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Input from '../Input';

describe('Input', () => {
  it('associates the label with the input', () => {
    render(<Input label="Email" />);
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('marks required fields', () => {
    render(<Input label="Email" required />);
    expect(screen.getByLabelText(/email/i)).toBeRequired();
  });

  it('shows the error and links it via aria-describedby', () => {
    render(<Input label="Email" error="Email is required" helperText="Work email" />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Email is required');
    expect(screen.queryByText('Work email')).not.toBeInTheDocument();
  });

  it('shows helper text when there is no error', () => {
    render(<Input label="Phone" helperText="Include country code" />);
    expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('Include country code');
  });

  it('accepts typing', async () => {
    render(<Input label="Name" />);
    await userEvent.type(screen.getByLabelText('Name'), 'Jane');
    expect(screen.getByLabelText('Name')).toHaveValue('Jane');
  });

  it('is disabled while loading', () => {
    render(<Input label="Name" loading />);
    expect(screen.getByLabelText('Name')).toBeDisabled();
  });
});
