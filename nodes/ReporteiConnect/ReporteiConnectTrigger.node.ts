import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { isSignatureValid } from './shared/signature';
import { apiRequest } from './shared/transport';

interface WebhookEndpoint {
	id: string;
	url: string;
	description: string | null;
	events: string[];
	active: boolean;
	secret?: string;
}

interface EndpointList {
	data: WebhookEndpoint[];
	limit: number;
}

const listEndpoints = async (context: IHookFunctions) =>
	(await apiRequest.call(context, 'GET', '/webhooks/endpoints')) as unknown as EndpointList;

const deleteEndpoint = async (context: IHookFunctions, id: string) => {
	try {
		await apiRequest.call(context, 'DELETE', `/webhooks/endpoints/${encodeURIComponent(id)}`);
	} catch (error) {
		if (error instanceof NodeApiError && error.httpCode === '404') return;
		throw new NodeApiError(context.getNode(), error as JsonObject);
	}
};

export class ReporteiConnectTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Reportei Connect Trigger',
		name: 'reporteiConnectTrigger',
		icon: {
			light: 'file:../../icons/reporteiConnect.svg',
			dark: 'file:../../icons/reporteiConnect.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description:
			'Starts the workflow when a customer connects an account, an integration changes or a post is published',
		defaults: {
			name: 'Reportei Connect Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'reporteiConnectApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'A Reportei Connect account has up to 5 webhook endpoints. Each active workflow with this trigger uses one, and so does a test while it listens.',
				name: 'limitNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: [
					{
						name: 'Integration Deleted',
						value: 'customer_integration.deleted',
						description: 'An integration was removed',
					},
					{
						name: 'Integration Status Updated',
						value: 'customer_integration.status_updated',
						description: 'An integration changed status, for example to expired',
					},
					{
						name: 'Metrics Completed',
						value: 'metrics.completed',
						description: 'An asynchronous metrics request was answered',
					},
					{
						name: 'Metrics Failed',
						value: 'metrics.failed',
						description: 'An asynchronous metrics request could not be answered',
					},
					{
						name: 'Post Failed',
						value: 'post.failed',
						description: 'A post could not be published',
					},
					{
						name: 'Post Partially Published',
						value: 'post.partially_published',
						description: 'Only part of a post was published',
					},
					{
						name: 'Post Published',
						value: 'post.published',
						description: 'A post was published',
					},
					{
						name: 'Session Account Connected',
						value: 'integration_session.oauth_saved',
						description: 'A customer connected an account through a connection link',
					},
					{
						name: 'Session Authorization Started',
						value: 'integration_session.oauth_started',
						description: 'A customer started to authorize a platform',
					},
					{
						name: 'Session Completed',
						value: 'integration_session.completed',
						description: 'A customer finished with a connection link',
					},
				],
				default: [],
				description: 'The events that start the workflow, for all the customers of the account',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default');
				const events = this.getNodeParameter('events') as string[];
				const staticData = this.getWorkflowStaticData('node');

				// Matched by URL and never by the stored ID alone: a test run starts with the static
				// data of the active workflow, whose endpoint has another URL and must stay.
				const { data } = await listEndpoints(this);
				const endpoint = data.find(({ url }) => url === webhookUrl);
				if (!endpoint) return false;

				const isUsable =
					endpoint.active &&
					endpoint.id === staticData.endpointId &&
					Boolean(staticData.secret) &&
					endpoint.events.length === events.length &&
					endpoint.events.every((event) => events.includes(event));
				if (isUsable) return true;

				await deleteEndpoint(this, endpoint.id);
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const webhookUrl = this.getNodeWebhookUrl('default');

				if (!webhookUrl?.startsWith('https://')) {
					throw new NodeOperationError(
						this.getNode(),
						'Reportei Connect only sends events to a public https address. Set WEBHOOK_URL on your n8n instance to its https address.',
						{
							description: `The current webhook URL is ${webhookUrl}`,
						},
					);
				}

				const { data, limit } = await listEndpoints(this);
				if (data.length >= limit) {
					const inUse = data
						.map(({ description, url }) => (description ? `${description} (${url})` : url))
						.join(', ');
					throw new NodeOperationError(
						this.getNode(),
						`Your Reportei Connect account already uses its ${limit} webhook endpoints. Delete one or deactivate a workflow that uses this trigger, then try again.`,
						{
							description: `Endpoints in use: ${inUse}`,
						},
					);
				}

				const { webhook_endpoint: endpoint } = (await apiRequest.call(
					this,
					'POST',
					'/webhooks/endpoints',
					{
						body: {
							url: webhookUrl,
							events: this.getNodeParameter('events') as string[],
							description: `n8n: ${this.getWorkflow().name ?? this.getNode().name}`.slice(0, 255),
						},
					},
				)) as unknown as { webhook_endpoint: WebhookEndpoint };

				const staticData = this.getWorkflowStaticData('node');
				staticData.endpointId = endpoint.id;
				staticData.secret = endpoint.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				if (!staticData.endpointId) return true;

				await deleteEndpoint(this, staticData.endpointId as string);
				delete staticData.endpointId;
				delete staticData.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const { secret } = this.getWorkflowStaticData('node');
		const { rawBody } = this.getRequestObject();
		const signature = this.getHeaderData()['connect-signature'] as string | undefined;

		if (!secret || !rawBody || !isSignatureValid(rawBody, signature, secret as string)) {
			const response = this.getResponseObject();
			response.status(401).json({ message: 'Invalid signature' });
			return { noWebhookResponse: true };
		}

		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData() as IDataObject)] };
	}
}
