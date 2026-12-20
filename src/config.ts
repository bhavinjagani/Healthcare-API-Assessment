import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env`);
  return value;
}

export const config = {
  apiKey: required('KSENSE_API_KEY'),
  baseUrl: required('KSENSE_BASE_URL'),
};