import type {
	IDataObject,
	IDisplayOptions,
	INodeProperties,
	INodePropertyRouting,
} from 'n8n-workflow';
import { CUSTOMER_TOKEN_HEADER } from './transport';

type Show = IDisplayOptions['show'];

const UUID_REGEX = '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$';

export const uuidMode = (placeholder: string) => ({
	displayName: 'By ID',
	name: 'id',
	type: 'string' as const,
	placeholder,
	validation: [
		{
			type: 'regex' as const,
			properties: { regex: UUID_REGEX, errorMessage: 'Not a valid ID' },
		},
	],
});

export const customerTokenField = (show: Show): INodeProperties => ({
	displayName: 'Customer Token',
	name: 'customerToken',
	type: 'string',
	typeOptions: { password: true },
	required: true,
	default: '',
	displayOptions: { show },
	description:
		"The 'api_token' that Customer: Create returned for this customer. It appears only once, on creation. Map it from where you stored it instead of typing it, because a typed value is saved in the workflow.",
	routing: {
		request: { headers: { [CUSTOMER_TOKEN_HEADER]: '={{ $value }}' } },
	},
});

export const integrationField = (show: Show, routing: INodePropertyRouting): INodeProperties => ({
	displayName: 'Integration',
	name: 'integrationId',
	type: 'resourceLocator',
	required: true,
	default: { mode: 'list', value: '' },
	displayOptions: { show },
	typeOptions: { loadOptionsDependsOn: ['customerToken', 'platform', 'network'] },
	description:
		"The account the customer connected. The ID is the 'uuid' that Integration: Get Many returns.",
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			typeOptions: { searchListMethod: 'getIntegrations', searchable: true },
		},
		uuidMode('e.g. 4addc0da-8583-4dbb-a0e9-c7e2e8470f50'),
	],
	routing,
});

/** Return All and Limit for the routes paginated with `page` and `per_page`. */
export const paginationFields = (show: Show): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: { show },
		description: 'Whether to return all results or only up to a given limit',
		routing: {
			send: { paginate: '={{ $value }}', type: 'query', property: 'per_page', value: '100' },
			operations: {
				pagination: {
					type: 'generic',
					properties: {
						continue:
							'={{ ($response.body?.meta?.current_page ?? 0) < ($response.body?.meta?.last_page ?? 0) }}',
						request: {
							qs: '={{ Object.assign({}, $request.qs, { page: ($response.body?.meta?.current_page ?? 0) + 1 }) }}' as unknown as IDataObject,
						},
					},
				},
			},
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 100 },
		default: 50,
		displayOptions: { show: { ...show, returnAll: [false] } },
		description: 'Max number of results to return',
		routing: {
			send: { type: 'query', property: 'per_page' },
			output: { maxResults: '={{ $value }}' },
		},
	},
];
