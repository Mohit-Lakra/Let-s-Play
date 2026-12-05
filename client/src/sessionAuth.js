import { Capacitor } from "@capacitor/core";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";
const native = Capacitor.isNativePlatform();
let token = null;
export async function restore() {
  token = native
    ? await SecureStorage.get("session")
    : localStorage.getItem("token");
  return token;
}
export function credential() {
  return token;
}
export async function signIn(value) {
  if (native) await SecureStorage.set("session", value);
  else localStorage.setItem("token", value);
  token = value;
  window.dispatchEvent(new Event("identity"));
}
export async function signOut() {
  if (native) await SecureStorage.remove("session");
  localStorage.removeItem("token");
  localStorage.removeItem("userId");
  token = null;
  window.dispatchEvent(new Event("identity"));
}
