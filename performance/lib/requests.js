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
