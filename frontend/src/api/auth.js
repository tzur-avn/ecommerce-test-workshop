import axios from "axios";
import { setAccessToken } from "./client";

const base = "/api/v1/auth";

export async function register({ email, password, full_name }) {
  const { data } = await axios.post(`${base}/register`, { email, password, full_name }, { withCredentials: true });
  setAccessToken(data.access_token);
  return data;
}

export async function login({ email, password }) {
  const { data } = await axios.post(`${base}/login`, { email, password }, { withCredentials: true });
  setAccessToken(data.access_token);
  return data;
}

export async function logout() {
  await axios.post(`${base}/logout`, {}, { withCredentials: true });
}

export async function fetchMe(accessToken) {
  const { data } = await axios.get(`${base}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return data;
}
