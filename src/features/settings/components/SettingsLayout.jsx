import PageContainer from '@/components/layout/PageContainer';
import SettingsNav from './SettingsNav';

/** Page frame for every settings screen: shared title + section tabs. */
const SettingsLayout = ({ documentTitle, children }) => (
  <PageContainer
    title="Settings"
    subtitle="Manage hospital preferences and your personal account."
    documentTitle={documentTitle}
  >
    <SettingsNav />
    {children}
  </PageContainer>
);

export default SettingsLayout;
