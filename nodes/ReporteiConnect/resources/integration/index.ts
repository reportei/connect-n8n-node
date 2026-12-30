import type { INodeProperties } from 'n8n-workflow';
import { customerTokenField, paginationFields } from '../../shared/descriptions';
import { throwOnRefusal } from '../../shared/transport';

const showForIntegration = { resource: ['integration'] };
const showForGetMany = { ...showForIntegration, operation: ['getAll'] };

export const integrationDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: showForIntegration },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many integrations',
				description: 'Retrieve a list of the accounts a customer connected',
				routing: {
					request: { method: 'GET', url: '/customer-integrations' },
					output: {
						postReceive: [
							throwOnRefusal,
							{ type: 'rootProperty', properties: { property: 'data' } },
						],
					},
				},
			},
		],
		default: 'getAll',
	},
	customerTokenField(showForGetMany),
	...paginationFields(showForGetMany),
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		displayOptions: { show: showForGetMany },
		description: 'Whether to return a simplified version of the response instead of the raw data',
		routing: {
			output: {
				postReceive: [
					{
						type: 'setKeyValue',
						enabled: '={{ $value }}',
						properties: {
							uuid: '={{ $responseItem.uuid }}',
							source_name: '={{ $responseItem.source_name }}',
							source_id: '={{ $responseItem.source_id }}',
							status: '={{ $responseItem.status }}',
							integration_slug: '={{ $responseItem.integration.slug }}',
							integration_name: '={{ $responseItem.integration.name }}',
							currency: '={{ $responseItem.currency ?? null }}',
							created_at: '={{ $responseItem.created_at }}',
							updated_at: '={{ $responseItem.updated_at }}',
						},
					},
				],
			},
		},
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: showForGetMany },
		options: [
			{
				displayName: 'Account Name',
				name: 'sourceName',
				type: 'string',
				default: '',
				description: 'Return only the accounts whose name contains this text',
				routing: { send: { type: 'query', property: 'source_name' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{
						name: 'Active',
						value: 'active',
						description: 'Ready to use',
					},
					{
						name: 'Expired',
						value: 'expired',
						description: 'The customer needs to authorize the account again',
					},
					{
						name: 'Revoked',
						value: 'revoked',
						description: 'Paused, or the customer withdrew access',
					},
					{
						name: 'Synchronization Error',
						value: 'synchronization_error',
					},
					{
						name: 'Synchronizing',
						value: 'synchronizing',
					},
				],
				default: 'active',
				description: 'Return only the integrations with this status',
				routing: { send: { type: 'query', property: 'status' } },
			},
		],
	},
];
