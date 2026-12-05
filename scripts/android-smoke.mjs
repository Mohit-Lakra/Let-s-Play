// Run against a fresh installation of the debug APK on an attached Android emulator.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(process.env.PLAYWRIGHT_MODULES + "/package.json");
const { _android } = require("playwright-core");
const [device] = await _android.devices();
if (!device) throw new Error("Expected an Android emulator");
let page;
try {
  const webview = await device.webView({ pkg: "dev.letsplay.sports", timeout: 60000 });
  page = await webview.page();
  page.setDefaultTimeout(45000);
  page.on("pageerror", error => console.error("Page error:", error.message));
  page.on("console", msg => { if (msg.type() === "error") console.error(msg.text()); });
  console.log("Connected to", page.url());
  await page.getByRole("button", { name: "Start Playing Now" }).click();
  await page.locator("input[type=password]").waitFor();
  console.log("Verified Android WebView landing screen and navigation to sign-in.");
} catch (error) {
  execFileSync("adb", ["shell", "uiautomator", "dump", "/sdcard/window.xml"]);
  console.error(execFileSync("adb", ["shell", "cat", "/sdcard/window.xml"], {encoding:"utf8"}).slice(-12000));
  execFileSync("adb", ["shell", "screencap", "-p", "/sdcard/launch.png"]);
  execFileSync("adb", ["pull", "/sdcard/launch.png", "launch.png"]);
  throw error;
} finally {
  await device.close();
}
