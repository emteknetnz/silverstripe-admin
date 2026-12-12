/**
 * Builds the body of POST cms/pages/<id>:move. `target` is a tree node (`parentId` 0 at the root) and
 * `previousSiblingId` is the item before `target`, for a drop `before` it.
 */
const buildMoveRequest = ({ target, position, previousSiblingId }) => {
  if (position === 'inside') {
    return { ParentID: target.id, After: 0 };
  }
  if (position === 'before') {
    return { ParentID: target.parentId, After: previousSiblingId ?? 0 };
  }
  return { ParentID: target.parentId, After: target.id };
};

export { buildMoveRequest };
