// Run against a fresh installation of the debug APK on an attached Android emulator.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(process.env.PLAYWRIGHT_MODULES + "/package.json");
const { _android } = require("playwright-core");
const [device] = await _android.devices();
if (!device) throw new Error("Expected an Android emulator");
let page;
try {
  // Android can recreate MainActivity while the emulator finishes booting.
  for (let attempt = 0; ; attempt++) {
    try {
      const webview = await device.webView({ pkg: "dev.letsplay.sports", timeout: 60000 });
      page = await webview.page();
      page.setDefaultTimeout(30000);
      const signIn = page.locator("input[type=password]");
      if (!await signIn.isVisible()) {
        await page.getByRole("button", { name: "Start Playing Now" }).click();
      }
      await signIn.waitFor();
      break;
    } catch (error) {
      if (attempt >= 2 || !/closed|detached/i.test(error.message)) throw error;
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
  }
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
