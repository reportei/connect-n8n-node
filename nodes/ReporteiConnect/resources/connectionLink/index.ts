import type { INodeProperties } from 'n8n-workflow';
import { customerTokenField } from '../../shared/descriptions';
import { throwOnRefusal } from '../../shared/transport';
import { mergeSessionLimits } from './limits';

const showForConnectionLink = { resource: ['connectionLink'] };
const showForCreate = { ...showForConnectionLink, operation: ['create'] };

export const connectionLinkDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: showForConnectionLink },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create connection link',
				description: 'Create a link where the customer authorizes their accounts',
				routing: {
					request: { method: 'POST', url: '/customer-integrations/session' },
					send: { preSend: [mergeSessionLimits] },
					output: {
						postReceive: [
							throwOnRefusal,
							{ type: 'rootProperty', properties: { property: 'integration_session' } },
						],
					},
				},
			},
		],
		default: 'create',
	},
	customerTokenField(showForCreate),
	{
		displayName: 'Expires In (Minutes)',
		name: 'expiresInMinutes',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 1440 },
		required: true,
		default: 60,
		displayOptions: { show: showForCreate },
		description:
			'How long the link stays valid, up to 1440 minutes (24 hours). A new link for the same customer invalidates the previous one.',
		routing: { send: { type: 'body', property: 'expires_in_minutes' } },
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		displayOptions: { show: showForCreate },
		description: 'Whether to return a simplified version of the response instead of the raw data',
		routing: {
			output: {
				postReceive: [
					{
						type: 'setKeyValue',
						enabled: '={{ $value }}',
						properties: {
							session_link: '={{ $responseItem.session_link }}',
							expires_at: '={{ $responseItem.expires_at }}',
							session_uuid: '={{ $responseItem.session_uuid }}',
							customer: '={{ $responseItem.customer }}',
							customer_uuid: '={{ $responseItem.customer_uuid }}',
							redirect_url: '={{ $responseItem.redirect_url }}',
						},
					},
				],
			},
		},
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: showForCreate },
		options: [
			{
				displayName: 'Close on Finish',
				name: 'closeOnFinish',
				type: 'boolean',
				default: true,
				description: 'Whether to close the tab when the customer finishes, instead of redirecting',
				routing: { send: { type: 'body', property: 'close_on_finish' } },
			},
			{
				displayName: 'Language',
				name: 'locale',
				type: 'options',
				options: [
					{ name: 'English', value: 'en' },
					{ name: 'French', value: 'fr' },
					{ name: 'Portuguese (Brazil)', value: 'pt_BR' },
					{ name: 'Spanish', value: 'es' },
				],
				default: 'en',
				description: 'The language of the authorization screen',
				routing: { send: { type: 'body', property: 'locale' } },
			},
			{
				displayName: 'Limit Reached URL',
				name: 'limitReachedUrl',
				type: 'string',
				default: '',
				placeholder: 'e.g. https://example.com/upgrade',
				description: 'Where to send the customer when a limit of this link blocks them',
				routing: { send: { type: 'body', property: 'limit_reached_url' } },
			},
			{
				displayName: 'Maximum Integrations',
				name: 'integrationCount',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				description: 'How many accounts the customer can connect',
			},
			{
				displayName: 'Platform Names or IDs',
				name: 'platforms',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getPlatforms' },
				default: [],
				description:
					'The platforms the customer can connect. Without it, the customer sees all the platforms of your plan. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Redirect URL',
				name: 'redirectUrl',
				type: 'string',
				default: '',
				placeholder: 'e.g. https://example.com/dashboard',
				description: 'Where to send the customer after they finish',
				routing: { send: { type: 'body', property: 'redirect_url' } },
			},
		],
	},
];
