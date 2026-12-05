// Inspect only this app's debug WebView on an attached test emulator.
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const adb = (...args) => execFileSync("adb", args, { encoding: "utf8" }).trim();
let target;
for (let attempt = 0; attempt < 30 && !target; attempt++) {
  const pid = adb("shell", "pidof", "dev.letsplay.sports");
  adb("forward", "tcp:9222", "localabstract:webview_devtools_remote_" + pid);
  try {
    const response = await fetch("http://127.0.0.1:9222/json/list");
    target = (await response.json()).find((page) => page.type === "page");
  } catch {}
  if (!target) await sleep(1000);
}
if (!target) throw Error("The installed app did not expose its debug WebView");

const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});
let serial = 0;
function evaluate(expression) {
  const id = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("WebView evaluation timed out")), 15000);
    function receive(event) {
      const reply = JSON.parse(event.data);
      if (reply.id !== id) return;
      clearTimeout(timer);
      socket.removeEventListener("message", receive);
      if (reply.error || reply.result?.exceptionDetails) reject(Error("WebView evaluation failed"));
      else resolve(reply.result.result.value);
    }
    socket.addEventListener("message", receive);
    socket.send(JSON.stringify({id, method:"Runtime.evaluate", params:{expression, returnByValue:true}}));
  });
}
async function waitFor(expression) {
  for (let i=0;i<30;i++) {
    if (await evaluate(expression)) return;
    await sleep(1000);
  }
  console.log(await evaluate("({url:location.href,title:document.title,text:document.body.innerText.slice(0,300),agent:navigator.userAgent})"));
  throw Error("Expected app screen was missing");
}
try {
  await waitFor("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==='Start Playing Now')");
  await evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Start Playing Now').click()");
  await waitFor("location.hash.includes('/login') && !!document.querySelector('input[type=password]')");
  console.log("Verified Android WebView landing screen and navigation to sign-in.");
} finally {
  socket.close();
}
