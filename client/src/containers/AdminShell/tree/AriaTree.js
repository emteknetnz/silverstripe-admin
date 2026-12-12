import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import {
  Button, ListLayout, Tree, TreeItem, TreeItemContent, TreeLoadMoreItem, Virtualizer,
} from 'react-aria-components';
import { useTreeData } from './useTreeData';

const ROW_HEIGHT = 32;

// TreeItem drops aria-current and aria-busy (filterDOMProps) and useGridListItem sets aria-posinset and aria-setsize from the
// loaded rows over any prop, so a branch opened with `at` would announce 5 of 100 instead of 205 of 250
const setRowAttributes = (element, node, isActive) => {
  if (element) {
    element.setAttribute('aria-posinset', node.posInSet);
    element.setAttribute('aria-setsize', node.setSize);
    if (node.isLoading) {
      element.setAttribute('aria-busy', 'true');
    } else {
      element.removeAttribute('aria-busy');
    }
    if (isActive) {
      element.setAttribute('aria-current', 'true');
    }
  }
};

const AriaTree = ({ listUrl, label, queryKeyPrefix, activeId, ancestors, onAction, renderLabel }) => {
  const { nodes, expand, collapse, loadMore, isLoading, error } = useTreeData({
    listUrl, queryKeyPrefix, activeId, ancestors,
  });

  // react-aria builds levels from nesting, so the flat nodes become a map of children by parent
  const { childrenByParent, loadMoreByParent, expandedKeys } = useMemo(() => {
    const children = {};
    const loaders = {};
    nodes.forEach((node) => {
      if (node.type) {
        loaders[node.parentId] = node;
      } else {
        children[node.parentId] = [...(children[node.parentId] || []), node];
      }
    });
    return {
      childrenByParent: children,
      loadMoreByParent: loaders,
      expandedKeys: new Set(nodes.filter((node) => node.isExpanded).map((node) => node.id)),
    };
  }, [nodes]);

  const handleExpandedChange = (next) => {
    [...next].filter((id) => !expandedKeys.has(id)).forEach(expand);
    [...expandedKeys].filter((id) => !next.has(id)).forEach(collapse);
  };

  // TreeLoadMoreItem renders its children only while isLoading, and the button must always be there
  const renderLoadMore = (parentId) => loadMoreByParent[parentId] && (
    <TreeLoadMoreItem key={`loadMore-${parentId}`} isLoading onLoadMore={() => loadMore(parentId)}>
      <button type="button" onClick={() => loadMore(parentId)}>Load more</button>
    </TreeLoadMoreItem>
  );

  const renderNodes = (parentId) => (childrenByParent[parentId] || []).map((node) => (
    <TreeItem
      key={node.id}
      id={node.id}
      textValue={node.title}
      hasChildItems={node.hasChildren}
      ref={(element) => setRowAttributes(element, node, node.id === activeId)}
      className={`tree__row tree__row--${node.item.meta.status || 'unknown'}`}
      onPress={(event) => {
        if (event.pointerType === 'keyboard') {
          return;
        }
        if (node.hasChildren) {
          (node.isExpanded ? collapse : expand)(node.id);
        } else if (onAction) {
          onAction(node.item);
        }
      }}
    >
      <TreeItemContent>
        {node.hasChildren ? (
          <Button
            slot="chevron"
            className={`tree__toggle tree__toggle--${node.isExpanded ? 'open' : 'closed'}`}
          />
        ) : <span aria-hidden="true" className="tree__toggle" />}
        {renderLabel ? renderLabel(node.item) : node.title}
      </TreeItemContent>
      {renderNodes(node.id)}
      {node.isExpanded && renderLoadMore(node.id)}
    </TreeItem>
  ));

  // TreeItem passes no key events to the row, and react-aria sends ArrowRight on an expanded row to its chevron button, so this runs in the capture phase
  const handleKeyDown = (event) => {
    const row = event.target.closest('[role="row"]');
    const node = row === event.target && nodes.find((candidate) => String(candidate.id) === row.dataset.key);
    if (!node) {
      return;
    }
    if (event.key === 'Enter' && onAction) {
      onAction(node.item);
    }
    const firstChild = (childrenByParent[node.id] || [])[0];
    if (event.key === 'ArrowRight' && node.isExpanded && firstChild) {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.querySelector(`[data-key="${firstChild.id}"]`)?.focus();
    }
  };

  if (error) {
    return <p role="alert">{error.message}</p>;
  }

  return (
    <div role="presentation" onKeyDownCapture={handleKeyDown}>
      <Virtualizer layout={ListLayout} layoutOptions={{ rowHeight: ROW_HEIGHT }}>
        <Tree
          className="tree tree--aria"
          aria-label={label}
          aria-busy={isLoading || undefined}
          expandedKeys={expandedKeys}
          onExpandedChange={handleExpandedChange}
        >
          {renderNodes(0)}
          {renderLoadMore(0)}
        </Tree>
      </Virtualizer>
    </div>
  );
};

AriaTree.propTypes = {
  listUrl: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  queryKeyPrefix: PropTypes.array,
  activeId: PropTypes.number,
  ancestors: PropTypes.arrayOf(PropTypes.number),
  onAction: PropTypes.func,
  renderLabel: PropTypes.func,
};

export default AriaTree;
