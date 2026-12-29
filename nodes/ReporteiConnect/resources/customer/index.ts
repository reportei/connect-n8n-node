import type { INodeProperties } from 'n8n-workflow';
import { paginationFields, uuidMode } from '../../shared/descriptions';
import { throwOnRefusal } from '../../shared/transport';

const showForCustomer = { resource: ['customer'] };
const showForCreate = { ...showForCustomer, operation: ['create'] };
const showForGet = { ...showForCustomer, operation: ['get'] };
const showForGetMany = { ...showForCustomer, operation: ['getAll'] };

export const customerDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: showForCustomer },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create customer',
				description: 'Create a new customer and return their token, which appears only this once',
				routing: {
					request: { method: 'POST', url: '/customers' },
					output: {
						postReceive: [
							throwOnRefusal,
							{ type: 'rootProperty', properties: { property: 'customer' } },
						],
					},
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get customer',
				description: 'Retrieve a customer, without their token',
				routing: {
					request: { method: 'GET' },
					output: {
						postReceive: [
							throwOnRefusal,
							{ type: 'rootProperty', properties: { property: 'customer' } },
						],
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many customers',
				description: 'Retrieve a list of customers, without their tokens',
				routing: {
					request: { method: 'GET', url: '/customers' },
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
	{
		displayName:
			"The output carries the customer token in 'api_token', and this is the only time it appears. Store it as a secret in the next step: without it you cannot create connection links, read metrics or publish for this customer.",
		name: 'tokenNotice',
		type: 'notice',
		default: '',
		displayOptions: { show: showForCreate },
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. Nathan Smith',
		displayOptions: { show: showForCreate },
		description: 'The name of the customer. It does not need to be unique.',
		routing: { send: { type: 'body', property: 'name' } },
	},
	{
		displayName: 'Customer',
		name: 'customerId',
		type: 'resourceLocator',
		required: true,
		default: { mode: 'list', value: '' },
		displayOptions: { show: showForGet },
		description: 'The customer to retrieve',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'getCustomers', searchable: true },
			},
			uuidMode('e.g. caedbbbe-7d93-476f-b965-bf97cd7ce874'),
		],
		routing: { request: { url: '=/customers/{{ toPathSegment($value) }}' } },
	},
	...paginationFields(showForGetMany),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: showForGetMany },
		options: [
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'Return only the customers whose name contains this text',
				routing: { send: { type: 'query', property: 'name' } },
			},
		],
	},
];
