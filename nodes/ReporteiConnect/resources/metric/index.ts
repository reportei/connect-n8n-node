import type { INodeProperties } from 'n8n-workflow';
import { formatDates } from '../../shared/dates';
import { customerTokenField, integrationField } from '../../shared/descriptions';
import { throwOnRefusal } from '../../shared/transport';
import { addMetricItems, splitMetricResults } from './items';

const showForMetric = { resource: ['metric'] };
const showForGetData = { ...showForMetric, operation: ['getData'] };

export const metricDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: showForMetric },
		options: [
			{
				name: 'Get Data',
				value: 'getData',
				action: 'Get metric data',
				description: 'Retrieve the results of one or more metrics for a period',
				routing: {
					request: { method: 'POST', url: '/metrics/get-data' },
					send: {
						preSend: [
							formatDates('start', 'end', 'comparison_start', 'comparison_end'),
							addMetricItems,
						],
					},
					output: { postReceive: [throwOnRefusal, splitMetricResults] },
				},
			},
		],
		default: 'getData',
	},
	customerTokenField(showForGetData),
	{
		displayName: 'Platform Name or ID',
		name: 'platform',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getPlatforms' },
		required: true,
		default: '',
		displayOptions: { show: showForGetData },
		description:
			'The platform of the integration, which defines the metrics you can choose. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	integrationField(showForGetData, {
		send: { type: 'body', property: 'customer_integration' },
	}),
	{
		displayName: 'Metric Names or IDs',
		name: 'metrics',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getMetrics', loadOptionsDependsOn: ['platform'] },
		required: true,
		default: [],
		displayOptions: { show: showForGetData },
		description:
			'The metrics to read, from the catalog of the platform, with the recommended ones first. Up to 50 per request, or 15 on trial and free plans. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Start Date',
		name: 'startDate',
		type: 'dateTime',
		typeOptions: { dateOnly: true },
		required: true,
		default: '',
		displayOptions: { show: showForGetData },
		description: 'The first day of the period. Trial and free plans read up to 62 days back.',
		routing: { send: { type: 'body', property: 'start' } },
	},
	{
		displayName: 'End Date',
		name: 'endDate',
		type: 'dateTime',
		typeOptions: { dateOnly: true },
		required: true,
		default: '',
		displayOptions: { show: showForGetData },
		description: 'The last day of the period',
		routing: { send: { type: 'body', property: 'end' } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: showForGetData },
		options: [
			{
				displayName: 'Comparison End Date',
				name: 'comparisonEndDate',
				type: 'dateTime',
				typeOptions: { dateOnly: true },
				default: '',
				description:
					"The last day of the period to compare with. Use it together with 'Comparison Start Date'.",
				routing: { send: { type: 'body', property: 'comparison_end' } },
			},
			{
				displayName: 'Comparison Start Date',
				name: 'comparisonStartDate',
				type: 'dateTime',
				typeOptions: { dateOnly: true },
				default: '',
				description:
					"The first day of the period to compare with. Use it together with 'Comparison End Date'.",
				routing: { send: { type: 'body', property: 'comparison_start' } },
			},
			{
				displayName: 'Timezone',
				name: 'timezone',
				type: 'string',
				default: 'America/Sao_Paulo',
				placeholder: 'e.g. Europe/Lisbon',
				description: 'The timezone of the period. Without it, the API uses America/Sao_Paulo.',
				routing: { send: { type: 'body', property: 'client_timezone' } },
			},
		],
	},
];
