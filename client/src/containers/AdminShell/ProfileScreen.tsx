import { useQueryClient } from '@tanstack/react-query';
import type { ApiRecord, ApiRoot } from '../../contract/types';
import { getApiUrl } from '../../lib/api/api';
import { _t } from '../../lib/i18n';
import { useApiRoot } from './ApiRootContext';
import { FormEditScreen } from './FormEditScreen';
import { useDocumentTitle } from './useDocumentTitle';

const asText = (value: unknown) => (typeof value === 'string' ? value : '');

/** The name `Member::getName()` builds: the first name alone when the surname is empty */
const joinName = (saved: ApiRecord) => {
  const surname = asText(saved.Surname);
  return surname === '' ? asText(saved.FirstName) : `${asText(saved.FirstName)} ${surname}`.trim();
};

/** The record form of the logged-in member, with no list around it and no Delete */
export const ProfileScreen = () => {
  const queryClient = useQueryClient();
  const { config } = useApiRoot();
  const title = _t('Admin.MY_PROFILE', 'My profile');
  useDocumentTitle(title);
  return (
    <div className="record-screen">
      <header className="record-screen__header">
        <h1 className="record-screen__title">{title}</h1>
      </header>
      <FormEditScreen
        recordUrl={`${getApiUrl()}/framework/members/${config.member.id}`}
        canDelete={false}
        onSaved={(saved) => {
          // The shell reads the API root once, so the saved name goes into its cached copy
          queryClient.setQueryData<ApiRoot>(['admin', 'root'], (root) =>
            root === undefined
              ? root
              : {
                  ...root,
                  config: { ...root.config, member: { ...config.member, name: joinName(saved) } },
                },
          );
        }}
      />
    </div>
  );
};
