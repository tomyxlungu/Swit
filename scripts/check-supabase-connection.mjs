import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const envPath = resolve(dirname(fileURLToPath(import.meta.url)), '../.env');
const requiredVariables = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
];

function parseEnv(contents) {
  const values = new Map();

  for (const line of contents.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }

    values.set(match[1], value);
  }

  return values;
}

let contents;
try {
  contents = await readFile(envPath, 'utf8');
} catch (error) {
  if (error.code === 'ENOENT') {
    console.error('Configuration error: root .env file was not found.');
  } else {
    console.error('Configuration error: unable to read the root .env file.');
  }
  process.exit(1);
}

const config = parseEnv(contents);
const missingVariables = requiredVariables.filter((name) => !config.get(name));
if (missingVariables.length > 0) {
  console.error(`Configuration error: missing ${missingVariables.join(', ')}.`);
  process.exit(1);
}

let projectUrl;
try {
  projectUrl = new URL(config.get('EXPO_PUBLIC_SUPABASE_URL'));
  if (
    !['https:', 'http:'].includes(projectUrl.protocol) ||
    projectUrl.username ||
    projectUrl.password ||
    projectUrl.search ||
    projectUrl.hash
  ) {
    throw new Error('Invalid project URL');
  }
} catch {
  console.error('Configuration error: EXPO_PUBLIC_SUPABASE_URL is not a valid HTTP(S) project URL.');
  process.exit(1);
}

const healthUrl = new URL('/auth/v1/health', projectUrl);
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 10_000);

try {
  const response = await fetch(healthUrl, {
    method: 'GET',
    headers: { apikey: config.get('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY') },
    signal: controller.signal,
    redirect: 'error',
    cache: 'no-store',
  });

  if (response.status === 401 || response.status === 403) {
    console.error(
      'Connection failed: Supabase rejected the API key. Verify it is the publishable key for this project.',
    );
    process.exitCode = 1;
  } else if (!response.ok) {
    console.error(
      `Connection failed: Supabase Auth health endpoint returned HTTP ${response.status}. Verify the project URL and Auth service status.`,
    );
    process.exitCode = 1;
  } else {
    console.log('Connection succeeded: Supabase Auth health endpoint is reachable.');
  }
} catch (error) {
  if (error.name === 'AbortError') {
    console.error('Connection failed: request timed out after 10 seconds.');
  } else {
    console.error(
      'Connection failed: network error or request could not be completed. Check internet access and project availability.',
    );
  }
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
}
