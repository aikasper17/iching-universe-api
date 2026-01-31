import {
  generateKeyPair,
} from 'crypto';
import {writeFileSync} from 'fs';

generateKeyPair('ed25519', {
  modulusLength: 4096,
  publicKeyEncoding: {
    type: 'spki',
    format: 'pem',
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem',
  },
}, (err, publicKey, privateKey) => {
  console.dir({
    err,
    publicKey,
    privateKey,
  });

  const env = '';

  if (typeof publicKey === 'string') {
    writeFileSync(`./.cert/${env}public-key.pem`, publicKey);
  }

  if (typeof privateKey === 'string') {
    writeFileSync(`./.cert/${env}private-key.pem`, privateKey);
  }
});
