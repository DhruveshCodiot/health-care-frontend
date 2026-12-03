import { render, screen } from '@testing-library/react';
import { Activity } from 'lucide-react';
import StatCard from '../StatCard';

describe('StatCard', () => {
  it('renders title, value, trend and description', () => {
    render(
      <StatCard
        title="Active Patients"
        value="44"
        trend="+4.2%"
        trendType="up"
        description="vs last week"
        icon={Activity}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Active Patients' })).toBeInTheDocument();
    expect(screen.getByText('44')).toBeInTheDocument();
    expect(screen.getByText('+4.2%')).toBeInTheDocument();
    expect(screen.getByText('vs last week')).toBeInTheDocument();
  });

  it('shows a skeleton instead of the value while loading', () => {
    render(<StatCard title="Available Beds" value="78" loading />);
    expect(screen.queryByText('78')).not.toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveAttribute('aria-busy', 'true');
  });

  it('colours a falling metric as good when trendIsGood is set', () => {
    render(<StatCard title="Wait time" value="12m" trend="-8%" trendType="down" trendIsGood />);
    expect(screen.getByText('-8%').className).toMatch(/good/);
  });
});
