import { createHmac, timingSafeEqual } from 'crypto';

const TOLERANCE_SECONDS = 300;

/**
 * Checks the `Connect-Signature` header, `t=<unix>,v1=<hex>`. It carries two `v1` values
 * during the 24 hours after a secret rotation.
 */
export function isSignatureValid(
	rawBody: Buffer | string,
	header: string | undefined,
	secret: string,
): boolean {
	const pairs = (header ?? '').split(',').map((part) => part.trim().split('='));
	const timestamp = pairs.find(([key]) => key === 't')?.[1] ?? '';

	if (
		!/^\d+$/.test(timestamp) ||
		Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANCE_SECONDS
	) {
		return false;
	}

	const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest();

	return pairs
		.filter(([key, value]) => key === 'v1' && /^[0-9a-f]{64}$/.test(value ?? ''))
		.some(([, value]) => timingSafeEqual(Buffer.from(value, 'hex'), expected));
}
