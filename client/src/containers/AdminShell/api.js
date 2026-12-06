import Config from 'lib/Config';

class ApiError extends Error {
  constructor(status, errors) {
    super(errors.length ? errors[0].value : `The API answered ${status}`);
    this.status = status;
    this.errors = errors;
  }
}

/**
 * Calls a JSON API address. A 204 answers null. A non-2xx answer throws an ApiError holding the error envelope.
 */
const callApi = async (method, url, body, headers = {}) => {
  const options = { method, credentials: 'same-origin', headers: { Accept: 'application/json', ...headers } };
  if (method !== 'GET') {
    options.headers['X-SecurityID'] = Config.get('SecurityID');
  }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  if (response.status === 204) {
    return null;
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, (json && json.errors) || []);
  }
  return json;
};

export { ApiError, callApi };
