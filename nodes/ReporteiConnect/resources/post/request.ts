import { createHash } from 'crypto';
import type { IDataObject, IExecuteSingleFunctions, IHttpRequestOptions } from 'n8n-workflow';

function isEmpty(value: unknown): boolean {
	if (value === undefined || value === null || value === '') return true;
	return typeof value === 'object' && Object.keys(value).length === 0;
}

function withoutEmptyValues(value: unknown): unknown {
	if (Array.isArray(value)) {
		return value.map(withoutEmptyValues).filter((entry) => !isEmpty(entry));
	}
	if (typeof value === 'object' && value !== null) {
		return Object.fromEntries(
			Object.entries(value)
				.map(([key, entry]) => [key, withoutEmptyValues(entry)])
				.filter(([, entry]) => !isEmpty(entry)),
		);
	}
	return value;
}

export async function dropEmptyValues(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	requestOptions.body = withoutEmptyValues(requestOptions.body) as IDataObject;
	return requestOptions;
}

/**
 * Without a key from the user, derives one from the execution, the item and the post, so that
 * Retry On Fail resends the same key and never publishes twice.
 */
export async function addIdempotencyKey(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const customKey = this.getNodeParameter('additionalFields.idempotencyKey', '') as string;
	const derivedKey = createHash('sha256')
		.update(
			JSON.stringify([
				this.getExecutionId(),
				this.getNode().id,
				this.getItemIndex(),
				requestOptions.qs,
				requestOptions.body,
			]),
		)
		.digest('hex');

	requestOptions.headers = {
		...requestOptions.headers,
		'Idempotency-Key': customKey || `n8n-${derivedKey}`,
	};
	return requestOptions;
}
