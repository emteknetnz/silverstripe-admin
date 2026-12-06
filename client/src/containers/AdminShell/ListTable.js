import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';

const HIDDEN_KEYS = ['meta', 'links'];

const ListTable = ({ items, editPath }) => {
  if (items.length === 0) {
    return <p>No records</p>;
  }
  const columns = Object.keys(items[0]).filter((key) => !HIDDEN_KEYS.includes(key));
  return (
    <table className="table">
      <thead>
        <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.ID}>
            {columns.map((column) => (
              <td key={column}>
                {column === 'ID'
                  ? <Link to={`${editPath}/${item.ID}`}>{item.ID}</Link>
                  : String(item[column] === null ? '' : item[column])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

ListTable.propTypes = {
  items: PropTypes.arrayOf(PropTypes.object).isRequired,
  editPath: PropTypes.string.isRequired,
};

export default ListTable;
