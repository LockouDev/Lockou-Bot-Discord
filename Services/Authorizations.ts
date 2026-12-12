import fs from 'node:fs';
import path from 'node:path';

export type Authorization = {

  userId: string;
  commandName: string;

};

const registryDir = path.join(process.cwd(), 'Registro');
const authorizationFilePath = path.join(registryDir, 'autorizacoes.json');

function ensureAuthorizationFile(): void {

  if (!fs.existsSync(registryDir)) {

    fs.mkdirSync(registryDir, { recursive: true });

  }

  if (!fs.existsSync(authorizationFilePath)) {

    fs.writeFileSync(authorizationFilePath, '[]', 'utf-8');

  }

}

export function loadAuthorizations(): Authorization[] {

  ensureAuthorizationFile();

  try {

    const content = fs.readFileSync(authorizationFilePath, 'utf-8');
    const parsed = JSON.parse(content);

    return Array.isArray(parsed) ? parsed : [];

  } catch {

    return [];

  }

}

export function saveAuthorizations(authorizations: Authorization[]): void {

  ensureAuthorizationFile();

  fs.writeFileSync(authorizationFilePath, JSON.stringify(authorizations, null, 2), 'utf-8');

}

export function isUserAuthorized(userId: string, commandName: string, botOwnerId: string | undefined): boolean {

  if (botOwnerId && userId === botOwnerId) {

    return true;

  }

  const authorizations = loadAuthorizations();

  return authorizations.some((auth) => auth.userId === userId && auth.commandName === commandName);

}
