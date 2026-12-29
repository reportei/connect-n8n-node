import type { IDataObject, IExecuteSingleFunctions, IHttpRequestOptions } from 'n8n-workflow';

export async function mergeSessionLimits(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const { platforms, integrationCount } = this.getNodeParameter('additionalFields', {}) as {
		platforms?: string[];
		integrationCount?: number;
	};
	const limits: IDataObject[] = [];

	if (platforms?.length) {
		limits.push({ name: 'available_integrations', value: platforms });
	}
	if (integrationCount) {
		limits.push({ name: 'integration_count', value: integrationCount });
	}
	if (limits.length) {
		requestOptions.body = { ...(requestOptions.body as IDataObject), limits };
	}
	return requestOptions;
}
