import { check, fail } from "k6";
import http from "k6/http";

const SUCCESS = http.expectedStatuses(200);

export function getJson(url, journey, contract) {
  const tags = { journey };
  const response = http.get(url, {
    responseCallback: SUCCESS,
    tags,
    timeout: "5s",
  });
  const body = parseJson(response);
  const statusValid = response.status === 200;
  const contractValid = statusValid && contract(body);
  check(
    response,
    {
      "response contract is valid": () => contractValid,
      "response status is 200": () => statusValid,
    },
    tags,
  );
  return { body, contractValid, response };
}

export function requireJson(url, contract, resourceName) {
  const result = getJson(url, "setup", contract);
  if (!result.contractValid) {
    fail(
      `Unable to load ${resourceName}; received HTTP ${result.response.status}.`,
    );
  }
  return result.body;
}

function parseJson(response) {
  try {
    return response.json();
  } catch (_error) {
    return null;
  }
}

/** Authenticated JSON request for state-changing journeys. Returns the parsed body and the response. */
export function requestJson(method, url, journey, contract, options) {
  const tags = { journey };
  const headers = { Accept: "application/json" };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  let payload = null;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(options.body);
  }
  // A refresh attempt may meet an expired token. That 401 is not a service failure; the caller logs in
  // again and retries, and a second 401 is then counted as a real failure.
  const response = http.request(method, url, payload, {
    headers,
    responseCallback: options.tolerateUnauthorized
      ? http.expectedStatuses(200, 401)
      : SUCCESS,
    tags,
    timeout: "5s",
  });
  const body = parseJson(response);
  if (options.tolerateUnauthorized && response.status === 401) {
    return { body, contractValid: false, response };
  }
  const statusValid = response.status === 200;
  const contractValid = statusValid && (!contract || contract(body));
  check(
    response,
    {
      "response contract is valid": () => contractValid,
      "response status is 200": () => statusValid,
    },
    tags,
  );
  return { body, contractValid, response };
}
