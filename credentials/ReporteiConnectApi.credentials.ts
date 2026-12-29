import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class ReporteiConnectApi implements ICredentialType {
	name = 'reporteiConnectApi';

	displayName = 'Reportei Connect API';

	icon: Icon = {
		light: 'file:../icons/reporteiConnect.svg',
		dark: 'file:../icons/reporteiConnect.dark.svg',
	};

	documentationUrl = 'https://github.com/reportei/n8n-nodes-reportei-connect#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'The API key of your Reportei Connect account. It gives access to the data of all your customers.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://connect.reportei.com/api',
			url: '/merchants/settings',
			headers: { Accept: 'application/json' },
		},
	};
}
