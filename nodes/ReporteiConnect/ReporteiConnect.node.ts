import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { getCustomers, getIntegrations, getPinterestBoards, getPosts } from './methods/listSearch';
import { getMetrics, getPlatforms, getYouTubeCategories } from './methods/loadOptions';
import { connectionLinkDescription } from './resources/connectionLink';
import { customerDescription } from './resources/customer';
import { integrationDescription } from './resources/integration';
import { metricDescription } from './resources/metric';
import { postDescription } from './resources/post';

export class ReporteiConnect implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Reportei Connect',
		name: 'reporteiConnect',
		icon: {
			light: 'file:../../icons/reporteiConnect.svg',
			dark: 'file:../../icons/reporteiConnect.dark.svg',
		},
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			"Connect your customers' marketing accounts, read their metrics and publish their posts",
		defaults: {
			name: 'Reportei Connect',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'reporteiConnectApi', required: true }],
		requestDefaults: {
			baseURL: 'https://connect.reportei.com/api',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			ignoreHttpStatusErrors: true,
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Connection Link', value: 'connectionLink' },
					{ name: 'Customer', value: 'customer' },
					{ name: 'Integration', value: 'integration' },
					{ name: 'Metric', value: 'metric' },
					{ name: 'Post', value: 'post' },
				],
				default: 'customer',
			},
			...connectionLinkDescription,
			...customerDescription,
			...integrationDescription,
			...metricDescription,
			...postDescription,
		],
	};

	methods = {
		listSearch: { getCustomers, getIntegrations, getPinterestBoards, getPosts },
		loadOptions: { getMetrics, getPlatforms, getYouTubeCategories },
	};
}
