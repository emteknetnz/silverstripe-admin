import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from './api';
import { flattenLeaves } from './schemaFields';

const getReportUrl = (name) => `${Config.get('apiUrl')}/reports/reports/${name}`;

const buildFilterQuery = (filters) => Object.keys(filters)
  .filter((key) => filters[key] !== '')
  .map((key) => `&filters[${encodeURIComponent(key)}]=${encodeURIComponent(filters[key])}`)
  .join('');

const exportReport = async (name, filters) => {
  const response = await fetch(`${getReportUrl(name)}:export`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-SecurityID': Config.get('SecurityID') },
    body: JSON.stringify({ filters }),
  });
  if (!response.ok) {
    throw new Error(`The export answered ${response.status}`);
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await response.blob());
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};

const ReportList = ({ sectionPath }) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['reports'],
    queryFn: () => callApi('GET', `${Config.get('apiUrl')}/reports/reports`),
  });
  if (isLoading) {
    return <p>Loading</p>;
  }
  if (error) {
    return <p role="alert">{error.message}</p>;
  }
  return (
    <ul className="report-list">
      {data.items.map((report) => (
        <li key={report.name}>
          <Link to={`${sectionPath}/${report.name}`}>{report.title}</Link>
          {report.description && <span>{` - ${report.description}`}</span>}
        </li>
      ))}
    </ul>
  );
};

const ReportView = ({ name, sectionPath }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState({});
  const [exportError, setExportError] = useState('');
  const applied = {};
  searchParams.forEach((value, key) => {
    applied[key] = value;
  });
  const report = useQuery({ queryKey: ['report', name], queryFn: () => callApi('GET', getReportUrl(name)) });
  const rows = useQuery({
    queryKey: ['report-rows', name, applied],
    queryFn: () => callApi('GET', `${getReportUrl(name)}/rows?limit=100${buildFilterQuery(applied)}`),
  });
  if (report.isLoading) {
    return <p>Loading</p>;
  }
  if (report.error || rows.error) {
    return <p role="alert">{(report.error || rows.error).message}</p>;
  }
  const fields = report.data.filterSchema ? flattenLeaves(report.data.filterSchema.schema.fields) : [];
  const stateFields = report.data.filterSchema ? report.data.filterSchema.state.fields : [];
  const getOptions = (field) => (stateFields.find((entry) => entry.id === field.id) || {}).source || [];
  const submit = (event) => {
    event.preventDefault();
    setSearchParams(draft);
  };
  return (
    <div className="report-screen">
      <p><Link to={sectionPath}>All reports</Link></p>
      <h2>{report.data.title}</h2>
      {fields.length > 0 && (
        <form onSubmit={submit}>
          {fields.map((field) => (
            <label key={field.name}>
              {field.title}
              <select
                value={draft[field.name] ?? applied[field.name] ?? ''}
                onChange={(event) => setDraft({ ...applied, ...draft, [field.name]: event.target.value })}
              >
                {getOptions(field).map((option) => (
                  <option key={option.value} value={option.value}>{option.title}</option>
                ))}
              </select>
            </label>
          ))}
          <button type="submit">Apply filters</button>
        </form>
      )}
      <button type="button" onClick={() => exportReport(name, applied).catch((error) => setExportError(error.message))}>
        Export
      </button>
      {exportError && <p role="alert">{exportError}</p>}
      {rows.isLoading ? <p>Loading</p> : (
        <table>
          <thead>
            <tr>{report.data.columns.map((column) => <th key={column.name}>{column.title}</th>)}</tr>
          </thead>
          <tbody>
            {rows.data.items.map((item, index) => (
              <tr key={item.ID || index}>
                {report.data.columns.map((column) => <td key={column.name}>{String(item[column.name] ?? '')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.data && <p>{`${rows.data.total} rows`}</p>}
    </div>
  );
};

const ReportScreen = ({ sectionPath, view }) => (view
  ? <ReportView name={view} sectionPath={sectionPath} />
  : <ReportList sectionPath={sectionPath} />);

ReportList.propTypes = { sectionPath: PropTypes.string.isRequired };
ReportView.propTypes = { name: PropTypes.string.isRequired, sectionPath: PropTypes.string.isRequired };
ReportScreen.propTypes = { sectionPath: PropTypes.string.isRequired, view: PropTypes.string };

export default ReportScreen;
