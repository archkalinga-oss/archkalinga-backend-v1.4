import { isIP } from 'node:net';

export function readTrustedProxyAddresses(value: string | undefined): string[] {
  if (!value?.trim()) return [];
  const addresses = value.split(',').map((address) => address.trim());
  if (addresses.length > 16 || addresses.some((address) => !isIP(address)))
    throw new Error('INVALID_TRUSTED_PROXY_ADDRESSES');
  return [...new Set(addresses)];
}
