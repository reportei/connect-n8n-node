import type { IDataObject, IHttpRequestOptions, PreSendAction } from 'n8n-workflow';

/**
 * Sends the date fields as `YYYY-MM-DD`. They may hold a text or, when they come from an
 * expression such as `$now`, a DateTime.
 */
export const formatDates = (...paths: string[]): PreSendAction =>
	async function (requestOptions: IHttpRequestOptions) {
		for (const path of paths) {
			const keys = path.split('.');
			const field = keys.pop() as string;
			const parent = keys.reduce<IDataObject | undefined>(
				(object, key) => object?.[key] as IDataObject | undefined,
				requestOptions.body as IDataObject,
			);
			const value: unknown = parent?.[field];
			if (!parent || !value) continue;

			parent[field] = (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10);
		}
		return requestOptions;
	};
