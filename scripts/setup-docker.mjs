import { randomBytes, createECDH } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../.env', import.meta.url));
const vapid = createECDH('prime256v1');
vapid.generateKeys();
const privateKey = Buffer.alloc(32);
const rawPrivateKey = vapid.getPrivateKey();
rawPrivateKey.copy(privateKey, 32 - rawPrivateKey.length);
const contents = [
  'FABAE_PORT=5173',
  'POSTGRES_PASSWORD=' + randomBytes(24).toString('hex'),
  'ACCESS_TOKEN_SECRET=' + randomBytes(48).toString('hex'),
  'VAPID_PUBLIC_KEY=' + vapid.getPublicKey().toString('base64url'),
  'VAPID_PRIVATE_KEY=' + privateKey.toString('base64url'),
  'VAPID_SUBJECT=mailto:dev@example.com',
  '',
  '# Optional integrations',
  'ADMIN_USERNAMES=',
  'VITE_GIPHY_API_KEY=',
  'CLOUDINARY_CLOUD_NAME=',
  'CLOUDINARY_API_KEY=',
  'CLOUDINARY_API_SECRET=',
  'OPENAI_API_KEY=',
  'GEMINI_API_KEY=',
  '',
].join('\n');
try {
  writeFileSync(file, contents, { flag: 'wx', mode: 0o600 });
  console.log('Đã tạo .env với khóa riêng cho Docker.');
} catch (error) {
  if (error.code === 'EEXIST') {
    console.error('.env đã tồn tại. Giữ nguyên tệp hiện có.');
    process.exitCode = 1;
  } else throw error;
}
