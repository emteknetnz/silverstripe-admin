import React, { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from '../api';
import HeadlessTree from '../tree/HeadlessTree';
import { buildMoveRequest } from './moveRequest';

const PageTree = ({ sectionPath, activeId }) => {
  const apiUrl = Config.get('apiUrl');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [moveError, setMoveError] = useState(null);
  const { data: record, isPending } = useQuery({
    queryKey: ['pagetree', 'record', activeId],
    queryFn: () => callApi('GET', `${apiUrl}/cms/pages/${activeId}`),
    enabled: Boolean(activeId),
    placeholderData: keepPreviousData,
  });

  // The ancestors must be known before the tree first loads its root, so the root loads the page holding the active
  // item. Once the tree has shown, it stays mounted, because a remount would lose the expanded branches.
  const hasShownTree = useRef(false);
  if (activeId && isPending && !hasShownTree.current) {
    return <nav aria-label="Page tree" className="page-tree"><p>Loading</p></nav>;
  }
  hasShownTree.current = true;

  const isRecordActive = Boolean(record) && String(record.ID) === String(activeId);
  const ancestors = isRecordActive ? ((record.meta && record.meta.ancestors) || []).map((ancestor) => ancestor.ID) : [];

  const handleMove = async (dragged, target, position) => {
    setMoveError(null);
    try {
      await callApi('POST', `${apiUrl}/cms/pages/${dragged.id}:move`, buildMoveRequest({ target, position }));
    } catch (error) {
      setMoveError(error.message);
    }
    await queryClient.invalidateQueries({ queryKey: ['pagetree'] });
  };

  return (
    <nav className="page-tree">
      {moveError && <p role="alert">{moveError}</p>}
      <HeadlessTree
        listUrl={`${apiUrl}/cms/pages`}
        label="Page tree"
        queryKeyPrefix={['pagetree']}
        activeId={activeId ? Number(activeId) : undefined}
        ancestors={ancestors}
        onAction={(page) => navigate(`${sectionPath}/edit/${page.ID}`)}
        onMove={handleMove}
      />
    </nav>
  );
};

PageTree.propTypes = {
  sectionPath: PropTypes.string.isRequired,
  activeId: PropTypes.string,
};

export default PageTree;
