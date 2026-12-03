import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import StippleGradient from '../StippleGradient';

describe('StippleGradient', () => {
  it('renders children above a CSS fallback when WebGL is unavailable', () => {
    const { container } = render(
      <StippleGradient colors={['#2563eb', '#ff7a59']} backgroundColor="#0b0b0f">
        <h2>Welcome</h2>
      </StippleGradient>,
    );
    const root = container.firstChild;

    expect(screen.getByRole('heading', { name: 'Welcome' })).toBeInTheDocument();
    expect(root.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true');
    // jsdom has no WebGL: the root keeps its CSS gradient (no data-webgl flag).
    expect(root).not.toHaveAttribute('data-webgl');
    expect(root.style.getPropertyValue('--stipple-a')).toBe('#2563eb');
    expect(root.style.getPropertyValue('--stipple-bg')).toBe('#0b0b0f');
  });

  it('exposes replay and tide controls that are safe without WebGL', () => {
    const ref = createRef();
    render(<StippleGradient ref={ref} />);
    expect(() => {
      ref.current.replay();
      ref.current.tide(0.2, 0.8);
    }).not.toThrow();
  });
});
