import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webpush = require("web-push");
const envPath = path.resolve(".env");
const examplePath = path.resolve(".env.example");
let contents = fs.existsSync(envPath)
  ? fs.readFileSync(envPath, "utf8")
  : fs.readFileSync(examplePath, "utf8");

const getValue = (name) => contents.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1]?.trim();
const setValue = (name, value) => {
  const line = `${name}=${value}`;
  const pattern = new RegExp(`^${name}=.*$`, "m");
  contents = pattern.test(contents)
    ? contents.replace(pattern, line)
    : `${contents.trimEnd()}\n${line}\n`;
};

if (!getValue("VAPID_PUBLIC_KEY") || !getValue("VAPID_PRIVATE_KEY")
  || getValue("VAPID_PUBLIC_KEY").startsWith("generate-")) {
  const keys = webpush.generateVAPIDKeys();
  setValue("VAPID_PUBLIC_KEY", keys.publicKey);
  setValue("VAPID_PRIVATE_KEY", keys.privateKey);
}
if (!getValue("VAPID_SUBJECT") || getValue("VAPID_SUBJECT").startsWith("mailto:") === false) {
  setValue("VAPID_SUBJECT", "mailto:dev@example.com");
}

fs.writeFileSync(envPath, contents);
console.log(`VAPID keys are ready in ${envPath}; keep this file private.`);
