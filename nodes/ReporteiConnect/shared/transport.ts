import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IN8nHttpFullResponse,
	INode,
	INodeExecutionData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const BASE_URL = 'https://connect.reportei.com/api';
export const CUSTOMER_TOKEN_HEADER = 'x-customer-token';

interface ApiRefusal {
	message?: string;
	error_code?: string;
	errors?: Record<string, string[]>;
	post_uuid?: string;
	retry_after?: number;
}

const NEXT_STEPS: Record<string, string> = {
	authentication_failed: 'Check the API key in the Reportei Connect API credential.',
	missing_customer_token: "Fill the 'Customer Token' parameter.",
	unauthorized:
		"Check the 'Customer Token' parameter. It is the 'api_token' that Customer: Create returned for this customer.",
	forbidden:
		'The customer, integration or post does not exist or belongs to another account. Check the ID and the customer token.',
	merchant_access_denied: 'Check the billing of your Reportei Connect account.',
	integration_expired:
		'The customer needs to authorize the account again. Create a connection link and send it to them.',
	integration_revoked:
		'The integration is paused or the customer withdrew access. To authorize it again, create a connection link and send it to them.',
	idempotency_key_reused: "Use a different 'Idempotency Key' for each post.",
	post_in_progress: "Wait for it to finish, or use another 'External Reference' for a new post.",
	post_already_published: "Use another 'External Reference' to publish a new post.",
};

function describeRefusal(refusal: ApiRefusal, statusCode: number): string {
	const details: string[] = [];

	if (refusal.errors) {
		for (const [field, messages] of Object.entries(refusal.errors)) {
			details.push(`${field}: ${messages.join(' ')}`);
		}
	}
	if (refusal.error_code && NEXT_STEPS[refusal.error_code]) {
		details.push(NEXT_STEPS[refusal.error_code]);
	}
	if (refusal.post_uuid) {
		details.push(`The existing post is ${refusal.post_uuid}.`);
	}
	if (statusCode === 404) {
		details.push('Check that it exists and belongs to this customer.');
	}
	if (statusCode === 429) {
		details.push(
			"When the node receives many items, space the requests out with 'Batching' under 'Request Options'.",
		);
	}
	if (statusCode >= 500) {
		details.push('Try again in a few moments.');
	}
	return details.join(' ');
}

export function toApiError(
	node: INode,
	response: IN8nHttpFullResponse,
	itemIndex?: number,
): NodeApiError {
	const { statusCode } = response;
	const refusal: ApiRefusal =
		response.body && typeof response.body === 'object' ? (response.body as ApiRefusal) : {};

	return new NodeApiError(node, refusal as JsonObject, {
		message:
			refusal.message ??
			(statusCode === 404
				? 'Reportei Connect did not find what you asked for'
				: `Reportei Connect answered with status ${statusCode}`),
		description: describeRefusal(refusal, statusCode),
		httpCode: String(statusCode),
		itemIndex,
		...(statusCode === 429 && {
			failure: {
				cause: 'rate-limited' as const,
				...(refusal.retry_after && { retryAfterMs: refusal.retry_after * 1000 }),
			},
		}),
		...(refusal.error_code === 'authentication_failed' && {
			failure: { cause: 'credential-invalid' as const },
		}),
	});
}

export async function throwOnRefusal(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	if (response.statusCode >= 400) {
		throw toApiError(this.getNode(), response, this.getItemIndex());
	}
	return items;
}

export async function apiRequest(
	this: ILoadOptionsFunctions | IHookFunctions,
	method: IHttpRequestMethods,
	url: string,
	options: Pick<IHttpRequestOptions, 'body' | 'qs' | 'headers'> = {},
): Promise<IDataObject> {
	const response = (await this.helpers.httpRequestWithAuthentication.call(
		this,
		'reporteiConnectApi',
		{
			...options,
			method,
			baseURL: BASE_URL,
			url,
			json: true,
			returnFullResponse: true,
			ignoreHttpStatusErrors: true,
		},
	)) as IN8nHttpFullResponse;

	if (response.statusCode >= 400) {
		throw toApiError(this.getNode(), response);
	}
	return response.body as IDataObject;
}
