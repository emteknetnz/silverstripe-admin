import { Link } from 'react-router-dom';
import { _t } from '../../lib/i18n';
import { useApiRoot } from './ApiRootContext';

export const ShellUser = () => {
  const { config } = useApiRoot();
  return (
    <div className="admin-shell__user">
      <span>{config.siteName}</span>
      <Link to="/myprofile">{config.member.name || _t('Admin.MY_PROFILE', 'My profile')}</Link>
      {/* A full page load, so the single-page app does not outlive the session */}
      <a href={config.logoutUrl}>{_t('SilverStripe\\Admin\\LeftAndMain.LOGOUT', 'Log out')}</a>
    </div>
  );
};
