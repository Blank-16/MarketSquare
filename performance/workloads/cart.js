import { fail } from "k6";
import http from "k6/http";
import exec from "k6/execution";
import { isCart } from "../lib/contracts.js";
import { requestJson } from "../lib/requests.js";

let session = null;

/** Logs every test account in once, in setup, so login rate limits are hit once per account. */
export function loginUsers(baseUrl, users) {
  return users.map((user) => ({
    email: user.email,
    password: user.password,
    token: login(baseUrl, user),
  }));
}

function login(baseUrl, user) {
  const response = http.post(
    `${baseUrl}/auth/login`,
    JSON.stringify({ email: user.email, password: user.password }),
    {
      headers: { "Content-Type": "application/json" },
      tags: { journey: "cart_login" },
      timeout: "10s",
    },
  );
  let token = null;
  try {
    token = response.json("accessToken");
  } catch (_error) {
    token = null;
  }
  if (response.status !== 200 || !token) {
    fail(`Login failed for a load-test account (HTTP ${response.status}).`);
  }
  return token;
}

/**
 * View, add, change quantity, remove. The cart ends where it started, so repeated sessions do not
 * grow it, and no order or payment is created.
 */
export function runCartSession(dataset, baseUrl) {
  if (dataset.cartable.length === 0) {
    fail(
      "No published product with an available variant and stock for the cart suite.",
    );
  }
  if (session === null) {
    const account =
      dataset.accounts[(exec.vu.idInTest - 1) % dataset.accounts.length];
    session = { account, token: account.token };
  }
  const target =
    dataset.cartable[Math.floor(Math.random() * dataset.cartable.length)];
  const lineId = target.variantId ?? target.productId;

  call("GET", `${baseUrl}/cart`, "cart_view", undefined, baseUrl);
  call(
    "POST",
    `${baseUrl}/cart/items`,
    "cart_add",
    { productId: target.productId, variantId: target.variantId, quantity: 1 },
    baseUrl,
  );
  call(
    "PUT",
    `${baseUrl}/cart/items/${lineId}`,
    "cart_update",
    { quantity: 2 },
    baseUrl,
  );
  call(
    "DELETE",
    `${baseUrl}/cart/items/${lineId}`,
    "cart_remove",
    undefined,
    baseUrl,
  );
}

/** Retries once with a fresh token when the 15 minute access token has expired. */
function call(method, url, journey, body, baseUrl) {
  const first = requestJson(method, url, journey, isCart, {
    body,
    token: session.token,
    tolerateUnauthorized: true,
  });
  if (first.response.status !== 401) {
    return first;
  }
  session.token = login(baseUrl, session.account);
  return requestJson(method, url, journey, isCart, {
    body,
    token: session.token,
  });
}
